import { prisma } from '../db/db.js';
import { expireStaleReservations } from '../services/reservation.service.js';
import { getIO } from '../socket.js';

const INTERVAL_MS = 10 * 1000; // run every 10 seconds

export const startExpiryJob = () => {
  console.log('Reservation expiry job started.');

  setInterval(async () => {
    try {
      const expiredReservations = await expireStaleReservations();

      if (expiredReservations.length === 0) return;

      console.log(`Expired ${expiredReservations.length} reservation(s).`);

      // Fetch updated stock for each affected drop and broadcast
      const io = getIO();
      const affectedDropIds = [...new Set(expiredReservations.map((r) => r.dropId))];

      const drops = await prisma.drop.findMany({
        where: { id: { in: affectedDropIds } },
        select: { id: true, availableStock: true },
      });

      drops.forEach((drop) => {
        io.emit('stock:updated', {
          dropId: drop.id,
          availableStock: drop.availableStock,
        });
        io.emit('reservation:expired', {
          dropId: drop.id,
        });
      });
    } catch (error) {
      console.error('[expiryJob]', error);
    }
  }, INTERVAL_MS);
};