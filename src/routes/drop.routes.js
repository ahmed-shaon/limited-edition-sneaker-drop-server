import { Router } from 'express';
import * as dropController from '../controllers/drop.controller.js';

export const dropRoutes = Router();
// POST /api/drops — Create a new merch drop
dropRoutes.post('/', dropController.handleCreateDrop);

// GET /api/drops — Get all active drops with top 3 recent purchasers
dropRoutes.get('/', dropController.handleGetActiveDrops);