import { prisma } from '../db/db.js';
import { getIO } from '../socket.js';

/**
 * Expire a single reservation by ID
 * - Marks reservation as EXPIRED
 * - Returns stock back to the drop
 * - Emits socket events
 */
const expireSingleReservation = async (reservationId, dropId) => {
  try {
    // Check reservation is still ACTIVE before expiring
    // (user may have completed purchase before timer fired)
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
    });

    if (!reservation || reservation.status !== 'ACTIVE') return;

    // Run expiry + stock return in a transaction
    await prisma.$transaction([
      prisma.reservation.update({
        where: { id: reservationId },
        data: { status: 'EXPIRED' },
      }),
      prisma.drop.update({
        where: { id: dropId },
        data: { availableStock: { increment: 1 } },
      }),
    ]);

    // Fetch updated stock
    const drop = await prisma.drop.findUnique({
      where: { id: dropId },
      select: { availableStock: true },
    });

    const io = getIO();

    // Emit precise stock update and expiry notification
    io.emit('stock:updated', { dropId, availableStock: drop.availableStock });
    io.emit('reservation:expired', { dropId, reservationId });

    console.log(`[expiryScheduler] Reservation ${reservationId} expired. Stock returned to drop ${dropId}.`);
  } catch (error) {
    console.error(`[expiryScheduler] Failed to expire reservation ${reservationId}:`, error);
  }
};

/**
 * Schedule a precise timeout for a single reservation
 */
export const scheduleExpiry = (reservation) => {
  const delay = new Date(reservation.expiresAt) - new Date();

  // If already expired, handle immediately
  if (delay <= 0) {
    expireSingleReservation(reservation.id, reservation.dropId);
    return;
  }

  setTimeout(() => {
    expireSingleReservation(reservation.id, reservation.dropId);
  }, delay);

  console.log(`[expiryScheduler] Scheduled expiry for reservation ${reservation.id} in ${Math.round(delay / 1000)}s`);
};

/**
 * On server startup, reschedule all active reservations that haven't expired yet
 * Handles the case where the server restarted and lost in-memory timers
 */
export const rescheduleOnStartup = async () => {
  try {
    const activeReservations = await prisma.reservation.findMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { gt: new Date() },
      },
    });

    if (activeReservations.length === 0) {
      console.log('[expiryScheduler] No active reservations to reschedule on startup.');
      return;
    }

    activeReservations.forEach(scheduleExpiry);
    console.log(`[expiryScheduler] Rescheduled ${activeReservations.length} active reservation(s) on startup.`);

    // Also immediately expire any reservations that expired while server was down
    const missedReservations = await prisma.reservation.findMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { lte: new Date() },
      },
    });

    if (missedReservations.length > 0) {
      console.log(`[expiryScheduler] Expiring ${missedReservations.length} missed reservation(s) from downtime.`);
      await Promise.all(
        missedReservations.map((r) => expireSingleReservation(r.id, r.dropId))
      );
    }
  } catch (error) {
    console.error('[expiryScheduler] Failed to reschedule on startup:', error);
  }
};