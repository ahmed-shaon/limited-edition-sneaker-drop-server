import {prisma} from '../db/db.js';
import { scheduleExpiry } from './expiryScheduler.js';

/**
 * Create a reservation atomically
 * - Checks if drop exists and is ACTIVE
 * - Checks if user already has an active reservation (on any drop)
 * - Atomically decrements available stock (oversell protection)
 * - Creates reservation record
 */
export const createReservation = async ({ userId, dropId }) => {
  // 1. Check drop exists and is ACTIVE
  const drop = await prisma.drop.findUnique({
    where: { id: dropId },
  });

  if (!drop) {
    throw new Error('DROP_NOT_FOUND');
  }

  if (drop.status !== 'ACTIVE') {
    throw new Error('DROP_NOT_ACTIVE');
  }

  // 2. Check if user already has an active reservation on any drop
  const existingReservation = await prisma.reservation.findFirst({
    where: {
      userId,
      status: 'ACTIVE',
    },
  });

  if (existingReservation) {
    // if the existing reservation is on the same drop
    if (existingReservation.dropId === dropId) {
      throw new Error('ALREADY_RESERVED_THIS_DROP');
    }
    throw new Error('ALREADY_HAS_ACTIVE_RESERVATION');
  }

  // 3. Atomic stock decrement — oversell protection
  // Only decrements if available_stock > 0, returns affected row count
  const result = await prisma.$executeRaw`
    UPDATE drops
    SET available_stock = available_stock - 1
    WHERE id = ${dropId}::uuid
    AND available_stock > 0
  `;

  // If 0 rows were updated, stock was already 0
  if (result === 0) {
    throw new Error('OUT_OF_STOCK');
  }

  // 4. Create the reservation record
  const reservation = await prisma.reservation.create({
    data: {
      userId,
      dropId,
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

    // 5. Schedule precise expiry timeout for this reservation
  scheduleExpiry(reservation);

  return reservation;
};

/**
 * Get active reservation by userId and dropId
 */
export const getActiveReservation = async ({ userId, dropId }) => {
  return await prisma.reservation.findFirst({
    where: {
      userId,
      dropId,
      status: 'ACTIVE',
    },
  });
};

/**
 * Get current active reservation for a user with drop details and time remaining
 */
export const getActiveReservationForUser = async ({ userId }) => {
  const reservation = await prisma.reservation.findFirst({
    where: {
      userId,
      status: 'ACTIVE',
    },
    include: {
      drop: {
        select: {
          id: true,
          name: true,
          description: true,
          price: true,
          imageUrl: true,
        },
      },
    },
  });

  if (!reservation) return null;

  // Calculate seconds remaining
  const now = new Date();
  const secondsRemaining = Math.max(
    0,
    Math.floor((new Date(reservation.expiresAt) - now) / 1000)
  );

  return {
    reservationId: reservation.id,
    dropId: reservation.dropId,
    status: reservation.status,
    reservedAt: reservation.reservedAt,
    expiresAt: reservation.expiresAt,
    secondsRemaining,
    drop: reservation.drop,
  };
};


/**
 * Cancel a reservation manually
 * - Returns stock back to the drop
 */
export const cancelReservation = async ({ userId, dropId }) => {
  const reservation = await prisma.reservation.findFirst({
    where: {
      userId,
      dropId,
      status: 'ACTIVE',
    },
  });

  if (!reservation) {
    throw new Error('RESERVATION_NOT_FOUND');
  }

  // Check if reservation has already expired
  if (new Date() > new Date(reservation.expiresAt)) {
    throw new Error('RESERVATION_EXPIRED');
  }

  // Run both operations in a transaction
  const [updatedReservation] = await prisma.$transaction([
    // Mark reservation as expired
    prisma.reservation.update({
      where: { id: reservation.id },
      data: { status: 'EXPIRED' },
    }),
    // Return stock back to the drop
    prisma.drop.update({
      where: { id: dropId },
      data: { availableStock: { increment: 1 } },
    }),
  ]);

  return updatedReservation;
};

/**
 * Expire stale reservations (called by background job)
 * - Finds all ACTIVE reservations past their expiresAt
 * - Marks them as EXPIRED
 * - Returns stock back to the drop
 * - Returns list of expired reservations for socket broadcast
 */
export const expireStaleReservations = async () => {
  const now = new Date();

  // Find all stale reservations
  const staleReservations = await prisma.reservation.findMany({
    where: {
      status: 'ACTIVE',
      expiresAt: { lt: now },
    },
  });

  if (staleReservations.length === 0) return [];

  // Group by dropId to batch the stock increments
  const stockIncrements = staleReservations.reduce((acc, reservation) => {
    acc[reservation.dropId] = (acc[reservation.dropId] || 0) + 1;
    return acc;
  }, {});

  const reservationIds = staleReservations.map((r) => r.id);

  // Run all updates in a transaction
  await prisma.$transaction([
    // Mark all stale reservations as EXPIRED
    prisma.reservation.updateMany({
      where: { id: { in: reservationIds } },
      data: { status: 'EXPIRED' },
    }),
    // Increment stock for each affected drop
    ...Object.entries(stockIncrements).map(([dropId, count]) =>
      prisma.drop.update({
        where: { id: dropId },
        data: { availableStock: { increment: count } },
      })
    ),
  ]);

  return staleReservations;
};