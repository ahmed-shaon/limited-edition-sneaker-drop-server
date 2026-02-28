import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';

export const authRoutes = Router();

// POST /api/auth/register
authRoutes.post('/register', authController.handleRegister);

// POST /api/auth/login
authRoutes.post('/login', authController.handleLogin);

