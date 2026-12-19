import { Server } from "socket.io";
import { socketAuth } from "../middleware/socketAuth.js";

export function initializeSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  // Authenticate every incoming socket connection.
  io.use(socketAuth);

  io.on("connection", async (socket) => {
    const user = socket.data.user;

    // Automatically join the authenticated user's rooms.
    await socket.join(`user:${user.id}`);
    await socket.join(`role:${user.role}`);

    console.log(
      `Socket connected: ${socket.id} | User: ${user.id} | Role: ${user.role}`,
    );

    socket.on("disconnect", (reason) => {
      console.log(`Socket disconnected: ${socket.id} | Reason: ${reason}`);
    });
  });

  return io;
}
