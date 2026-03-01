import { Router } from 'express';
import * as dropController from '../controllers/drop.controller.js';

export const dropRoutes = Router();

// GET /api/drops — Get all active drops with top 3 recent purchasers
dropRoutes.get('/', dropController.handleGetActiveDrops);

// POST /api/drops — Create a new merch drop
dropRoutes.post('/', dropController.handleCreateDrop);

// PATCH /api/drops/:id/activate — Manually activate a drop
dropRoutes.patch('/:id/activate', dropController.handleActivateDrop);

// PATCH /api/drops/:id/end — Manually end a drop
dropRoutes.patch('/:id/end', dropController.handleEndDrop);

// PATCH /api/drops/:id/stock — Update totalStock
dropRoutes.patch('/:id/stock', dropController.handleUpdateStock);