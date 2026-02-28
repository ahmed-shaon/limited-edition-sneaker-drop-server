import {prisma} from '../db/db.js';

/**
 * Complete a purchase
 * - Checks user has an active reservation for the drop
 * - Checks reservation has not expired
 * - Creates purchase record
 * - Marks reservation as COMPLETED
 * All in a single transaction
 */
export const completePurchase = async ({ userId, dropId }) => {
  // 1. Check active reservation exists for this user and drop
  const reservation = await prisma.reservation.findFirst({
    where: {
      userId,
      dropId,
      status: 'ACTIVE',
    },
    include: {
      drop: {
        select: {
          id: true,
          name: true,
          price: true,
          availableStock: true,
        },
      },
    },
  });

  if (!reservation) {
    throw new Error('RESERVATION_NOT_FOUND');
  }

  // 2. Check reservation has not expired
  if (new Date() > new Date(reservation.expiresAt)) {
    throw new Error('RESERVATION_EXPIRED');
  }

  // 3. Run purchase + mark reservation complete in a transaction
  const [purchase] = await prisma.$transaction([
    // Create purchase record
    prisma.purchase.create({
      data: {
        userId,
        dropId,
        reservationId: reservation.id,
        pricePaid: reservation.drop.price,
      },
      include: {
        drop: {
          select: {
            id: true,
            name: true,
            price: true,
            availableStock: true,
          },
        },
        user: {
          select: {
            username: true,
          },
        },
      },
    }),
    // Mark reservation as COMPLETED
    prisma.reservation.update({
      where: { id: reservation.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    }),
  ]);

  return purchase;
};

/**
 * Get top 3 recent purchasers for a drop
 * Used to update the activity feed after a purchase
 */
export const getTopPurchasers = async ({ dropId }) => {
  const purchases = await prisma.purchase.findMany({
    where: { dropId },
    orderBy: { purchasedAt: 'desc' },
    take: 3,
    include: {
      user: {
        select: { username: true },
      },
    },
  });

  return purchases.map((p) => p.user.username);
};