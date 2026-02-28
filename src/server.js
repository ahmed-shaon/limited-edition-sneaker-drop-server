import http from 'http';
import app from './app.js';
import { init } from './socket.js';
// import { startExpiryJob } from './jobs/expiryJob.js';
import { rescheduleOnStartup } from './services/expiryScheduler.js';

const PORT = process.env.PORT || 3000;

const httpServer = http.createServer(app);
init(httpServer);

httpServer.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  // startExpiryJob();
  // Reschedule any active reservations that survived a server restart
  await rescheduleOnStartup();
});