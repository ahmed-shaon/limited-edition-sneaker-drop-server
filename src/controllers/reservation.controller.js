import * as reservationService from '../services/reservation.service.js';
import { getIO } from '../socket.js';
import {prisma} from '../db/db.js';


/**
 * GET /api/reservations/active
 * Get current user's active reservation (protected)
 */
export const handleGetActiveReservation = async (req, res) => {
  try {
    const userId = req.userId;

    const reservation = await reservationService.getActiveReservationForUser({ userId });

    if (!reservation) {
      return res.status(200).json({
        success: true,
        message: 'No active reservation found.',
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      data: reservation,
    });
  } catch (error) {
    console.error('[handleGetActiveReservation]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

/**
 * POST /api/reservations
 * Reserve a drop (protected)
 */
export const handleCreateReservation = async (req, res) => {
  try {
    const { dropId } = req.body;
    const userId = req.userId; // set by authenticate middleware

    // --- Validation ---
    if (!dropId || typeof dropId !== 'string' || dropId.trim() === '') {
      return res.status(400).json({ success: false, message: 'dropId is required.' });
    }
    // --- End Validation ---

    const reservation = await reservationService.createReservation({ userId, dropId });

    // Fetch updated availableStock to broadcast
    const drop = await prisma.drop.findUnique({
      where: { id: dropId },
      select: { availableStock: true },
    });

    // Broadcast stock update to all connected clients
    getIO().emit('stock:updated', {
      dropId,
      availableStock: drop.availableStock,
    });

    return res.status(201).json({
      success: true,
      message: 'Item reserved successfully. You have 60 seconds to complete your purchase.',
      data: {
        reservationId: reservation.id,
        dropId: reservation.dropId,
        expiresAt: reservation.expiresAt,
        drop: reservation.drop,
      },
    });
  } catch (error) {
    if (error.message === 'DROP_NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Drop not found.' });
    }
    if (error.message === 'DROP_NOT_ACTIVE') {
      return res.status(400).json({ success: false, message: 'This drop is not currently active.' });
    }
    if (error.message === 'ALREADY_RESERVED_THIS_DROP') {
      return res.status(409).json({ success: false, message: 'You already have an active reservation for this drop.' });
    }
    if (error.message === 'ALREADY_HAS_ACTIVE_RESERVATION') {
      return res.status(409).json({ success: false, message: 'You already have an active reservation. Complete or cancel it first.' });
    }
    if (error.message === 'OUT_OF_STOCK') {
      return res.status(409).json({ success: false, message: 'Sorry, this item is out of stock.' });
    }
    console.error('[handleCreateReservation]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

/**
 * DELETE /api/reservations/:dropId
 * Cancel a reservation manually (protected)
 */
export const handleCancelReservation = async (req, res) => {
  try {
    const { dropId } = req.params;
    const userId = req.userId;

    const reservation = await reservationService.cancelReservation({ userId, dropId });

    // Fetch updated availableStock to broadcast
    const drop = await prisma.drop.findUnique({
      where: { id: dropId },
      select: { availableStock: true },
    });

    // Broadcast stock update to all connected clients
    getIO().emit('stock:updated', {
      dropId,
      availableStock: drop.availableStock,
    });

    return res.status(200).json({
      success: true,
      message: 'Reservation cancelled successfully.',
      data: reservation,
    });
  } catch (error) {
    if (error.message === 'RESERVATION_NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Active reservation not found.' });
    }
    if (error.message === 'RESERVATION_EXPIRED') {
      return res.status(400).json({ success: false, message: 'Reservation has already expired.' });
    }
    console.error('[handleCancelReservation]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};