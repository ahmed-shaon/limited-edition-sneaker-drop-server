import { prisma } from '../db/db.js';
import { getIO } from '../socket.js';

/**
 * Shape a drop for socket broadcast
 */
const shapeDrop = (drop) => ({
  id: drop.id,
  name: drop.name,
  description: drop.description,
  price: drop.price,
  totalStock: drop.totalStock,
  availableStock: drop.availableStock,
  imageUrl: drop.imageUrl,
  startsAt: drop.startsAt,
  endsAt: drop.endsAt,
  status: drop.status,
  createdAt: drop.createdAt,
  recentPurchasers: drop.purchases?.map((p) => p.user.username) ?? [],
});

const purchasesInclude = {
  purchases: {
    orderBy: { purchasedAt: 'desc' },
    take: 3,
    include: { user: { select: { username: true } } },
  },
};

/**
 * Activate a drop — set status to ACTIVE and notify all clients
 */
export const activateDrop = async (dropId) => {
  try {
    const drop = await prisma.drop.findUnique({ where: { id: dropId } });

    if (!drop || drop.status !== 'SCHEDULED') return;

    const updatedDrop = await prisma.drop.update({
      where: { id: dropId },
      data: { status: 'ACTIVE' },
      include: purchasesInclude,
    });

    getIO().emit('drop:activated', shapeDrop(updatedDrop));
    console.log(`[dropScheduler] Drop "${updatedDrop.name}" activated.`);
  } catch (error) {
    console.error(`[dropScheduler] Failed to activate drop ${dropId}:`, error);
  }
};

/**
 * End a drop — set status to ENDED, cancel all active reservations,
 * return stock, and notify all clients
 */
export const endDrop = async (dropId) => {
  try {
    const drop = await prisma.drop.findUnique({ where: { id: dropId } });

    if (!drop || drop.status === 'ENDED') return;

    // Find all active reservations for this drop
    const activeReservations = await prisma.reservation.findMany({
      where: { dropId, status: 'ACTIVE' },
    });

    // Cancel all active reservations in a transaction
    await prisma.$transaction([
      prisma.drop.update({
        where: { id: dropId },
        data: { status: 'ENDED' },
      }),
      prisma.reservation.updateMany({
        where: { dropId, status: 'ACTIVE' },
        data: { status: 'EXPIRED' },
      }),
    ]);

    const io = getIO();

    // Notify each affected user their reservation was cancelled
    activeReservations.forEach((r) => {
      io.emit('reservation:expired', {
        dropId,
        reservationId: r.id,
        reason: 'DROP_ENDED',
      });
    });

    // Notify all clients the drop has ended — frontend removes it from list
    io.emit('drop:ended', { dropId });

    console.log(`[dropScheduler] Drop "${drop.name}" ended. ${activeReservations.length} reservation(s) cancelled.`);
  } catch (error) {
    console.error(`[dropScheduler] Failed to end drop ${dropId}:`, error);
  }
};

/**
 * Schedule automatic activation at startsAt
 */
export const scheduleActivation = (drop) => {
  const delay = new Date(drop.startsAt) - new Date();

  if (delay <= 0) {
    activateDrop(drop.id);
    return;
  }

  setTimeout(() => activateDrop(drop.id), delay);
  console.log(`[dropScheduler] Scheduled activation for drop "${drop.name}" in ${Math.round(delay / 1000)}s`);
};

/**
 * Schedule automatic ending at endsAt
 */
export const scheduleEnding = (drop) => {
  if (!drop.endsAt) return;

  const delay = new Date(drop.endsAt) - new Date();

  if (delay <= 0) {
    endDrop(drop.id);
    return;
  }

  setTimeout(() => endDrop(drop.id), delay);
  console.log(`[dropScheduler] Scheduled ending for drop "${drop.name}" in ${Math.round(delay / 1000)}s`);
};

/**
 * On server startup — reschedule all pending drops
 * Handles 5 cases:
 * 1. SCHEDULED, startsAt in future → schedule activation
 * 2. SCHEDULED, startsAt passed, endsAt in future or no endsAt → activate now + schedule ending
 * 3. SCHEDULED, startsAt passed, endsAt also passed → skip activation, go straight to ENDED
 * 4. ACTIVE, endsAt in future → schedule ending
 * 5. ACTIVE, endsAt passed → end immediately
 */
export const rescheduleDropsOnStartup = async () => {
  try {
    const now = new Date();

    // Case 1 — SCHEDULED, startsAt in future
    const pendingDrops = await prisma.drop.findMany({
      where: { status: 'SCHEDULED', startsAt: { gt: now } },
    });
    pendingDrops.forEach(scheduleActivation);

    // Case 2 & 3 — SCHEDULED, startsAt has passed
    const missedStartDrops = await prisma.drop.findMany({
      where: { status: 'SCHEDULED', startsAt: { lte: now } },
    });

    for (const drop of missedStartDrops) {
      const endsAtPassed = drop.endsAt && new Date(drop.endsAt) <= now;

      if (endsAtPassed) {
        // Case 3 — both startsAt and endsAt passed during downtime
        // Skip activation, go straight to ENDED
        await prisma.drop.update({
          where: { id: drop.id },
          data: { status: 'ENDED' },
        });
        console.log(`[dropScheduler] Drop "${drop.name}" skipped activation — already past endsAt. Marked as ENDED.`);
      } else {
        // Case 2 — startsAt passed but endsAt hasn't (or no endsAt)
        await activateDrop(drop.id);
        // Schedule ending if endsAt exists
        if (drop.endsAt) scheduleEnding(drop);
      }
    }

    // Case 4 — ACTIVE, endsAt in future
    const activeDrops = await prisma.drop.findMany({
      where: { status: 'ACTIVE', endsAt: { gt: now } },
    });
    activeDrops.forEach(scheduleEnding);

    // Case 5 — ACTIVE, endsAt has passed
    const missedEndDrops = await prisma.drop.findMany({
      where: { status: 'ACTIVE', endsAt: { lte: now } },
    });
    await Promise.all(missedEndDrops.map((d) => endDrop(d.id)));

    console.log(
      `[dropScheduler] Startup complete.\n` +
      `  Pending activations scheduled: ${pendingDrops.length}\n` +
      `  Missed starts processed: ${missedStartDrops.length}\n` +
      `  Active endings scheduled: ${activeDrops.length}\n` +
      `  Missed endings processed: ${missedEndDrops.length}`
    );
  } catch (error) {
    console.error('[dropScheduler] Failed to reschedule drops on startup:', error);
  }
};