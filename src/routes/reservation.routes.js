import { Router } from 'express';
import * as reservationController from '../controllers/reservation.controller.js';
import { authenticate } from '../middlewares/authenticate.js';

export const reservationRoutes = Router();

// GET /api/reservations/active — Get current user's active reservation (protected)
reservationRoutes.get('/active', authenticate, reservationController.handleGetActiveReservation);

// POST /api/reservations — Reserve a drop (protected)
reservationRoutes.post('/', authenticate, reservationController.handleCreateReservation);

// DELETE /api/reservations/:dropId — Cancel a reservation (protected)
reservationRoutes.delete('/:dropId', authenticate, reservationController.handleCancelReservation);

