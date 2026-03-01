import http from 'http';
import app from './app.js';
import { init } from './socket.js';
import { rescheduleOnStartup } from './services/expiryScheduler.js';
import { rescheduleDropsOnStartup } from './services/dropScheduler.js';

const PORT = process.env.PORT || 3000;

const httpServer = http.createServer(app);
init(httpServer);

httpServer.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  await rescheduleDropsOnStartup(); // reschedule drop activations and endings
  await rescheduleOnStartup();      // reschedule reservation expiries
});