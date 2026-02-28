import express from 'express';
import cors from 'cors';
import { dropRoutes } from './routes/drop.routes.js';
import { authRoutes } from './routes/auth.routes.js';
import { reservationRoutes } from './routes/reservation.routes.js';
import { purchaseRoutes } from './routes/purchase.routes.js';

const app = express();
app.use(express.json());
app.use(cors());
app.use('/api/drops', dropRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/purchases', purchaseRoutes);

//health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Server is healthy!' });
});

export default app;