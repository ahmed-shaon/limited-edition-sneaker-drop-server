import { Router } from 'express';
import * as purchaseController from '../controllers/purchase.controller.js';
import { authenticate } from '../middlewares/authenticate.js';

export const purchaseRoutes = Router();

// POST /api/purchases — Complete a purchase (protected)
purchaseRoutes.post('/', authenticate, purchaseController.handleCompletePurchase);
