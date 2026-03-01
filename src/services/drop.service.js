import { prisma } from '../db/db.js';
import { scheduleActivation, scheduleEnding, activateDrop, endDrop } from './dropScheduler.js';


const purchasesInclude = {
  purchases: {
    orderBy: { purchasedAt: 'desc' },
    take: 3,
    include: { user: { select: { username: true } } },
  },
};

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

/**
 * Create a new merch drop and schedule activation/ending
 */
export const createDrop = async (data) => {
  const { name, description, price, totalStock, imageUrl, startsAt, endsAt } = data;

  const drop = await prisma.drop.create({
    data: {
      name,
      description,
      price,
      totalStock,
      availableStock: totalStock,
      imageUrl,
      startsAt: new Date(startsAt),
      endsAt: endsAt ? new Date(endsAt) : null,
      status: 'SCHEDULED',
    },
  });

  // Schedule automatic activation and ending
  scheduleActivation(drop);
  if (drop.endsAt) scheduleEnding(drop);

  return drop;
};

/**
 * Get all active drops with top 3 recent purchasers
 */
export const getActiveDrops = async () => {
  const drops = await prisma.drop.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { startsAt: 'desc' },
    include: purchasesInclude,
  });

  return drops.map(shapeDrop);
};

/**
 * Manually activate a drop before its startsAt
 */
export const activateDropNow = async (dropId) => {
  const drop = await prisma.drop.findUnique({ where: { id: dropId } });

  if (!drop) throw new Error('DROP_NOT_FOUND');
  if (drop.status === 'ACTIVE') throw new Error('DROP_ALREADY_ACTIVE');
  if (drop.status === 'ENDED') throw new Error('DROP_ALREADY_ENDED');

  await activateDrop(dropId);

  const updatedDrop = await prisma.drop.findUnique({
    where: { id: dropId },
    include: purchasesInclude,
  });

  return shapeDrop(updatedDrop);
};

/**
 * Manually end a drop at any time
 * Rejects if there are active reservations — user must wait for them to expire
 */
export const endDropNow = async (dropId) => {
  const drop = await prisma.drop.findUnique({ where: { id: dropId } });

  if (!drop) throw new Error('DROP_NOT_FOUND');
  if (drop.status === 'ENDED') throw new Error('DROP_ALREADY_ENDED');

  // Check for active reservations — manual end cannot cancel them
  const activeReservations = await prisma.reservation.count({
    where: { dropId, status: 'ACTIVE' },
  });

  if (activeReservations > 0) {
    throw new Error('DROP_HAS_ACTIVE_RESERVATIONS');
  }

  await endDrop(dropId);
};

/**
 * Update totalStock and recalculate availableStock
 */
export const updateDropStock = async (dropId, newTotalStock) => {
  const drop = await prisma.drop.findUnique({ where: { id: dropId } });

  if (!drop) throw new Error('DROP_NOT_FOUND');
  if (drop.status === 'ENDED') throw new Error('DROP_ALREADY_ENDED');

  // Calculate how much stock has been consumed (reserved + purchased)
  const consumed = drop.totalStock - drop.availableStock;

  // New availableStock = newTotalStock - consumed
  // Make sure it never goes below 0
  const newAvailableStock = Math.max(0, newTotalStock - consumed);

  const updatedDrop = await prisma.drop.update({
    where: { id: dropId },
    data: {
      totalStock: newTotalStock,
      availableStock: newAvailableStock,
    },
    include: purchasesInclude,
  });

  return shapeDrop(updatedDrop);
};