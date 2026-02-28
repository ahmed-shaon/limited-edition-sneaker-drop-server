import express from 'express';
import { dropRoutes } from './routes/drop.routes.js';
import { authRoutes } from './routes/auth.routes.js';

const app = express();
app.use(express.json());
app.use('/api/drops', dropRoutes);
app.use('/api/auth', authRoutes);

//health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Server is healthy!' });
});

export default app;