import http from "http";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import { config } from "./config/env.js";
import { startScheduler } from "./services/scheduler.js";
import { startLayoutSentMailListener } from "./services/layoutSentMailService.js";
import { setIO } from "./services/socketService.js";
import { initializeSocket } from "./sockets/index.js";

const httpServer = http.createServer(app);

const io = initializeSocket(httpServer);
setIO(io);

connectDB()
  .then(() => {
    httpServer.listen(config.port, () => {
      console.log(`EMS API running on port ${config.port}`);
      console.log(`Socket.IO server running on port ${config.port}`);

      if (config.nodeEnv !== "test") startScheduler();
      startLayoutSentMailListener();
    });
  })
  .catch((err) => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });
