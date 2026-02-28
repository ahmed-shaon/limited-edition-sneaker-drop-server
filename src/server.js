import http from 'http';
import app from './app.js';
import { init } from './socket.js';
import { startExpiryJob } from './jobs/expiryJob.js';

const PORT = process.env.PORT || 3000;

const httpServer = http.createServer(app);
init(httpServer);

httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  startExpiryJob();
});