import { Server } from 'socket.io';
import { socketAuth } from '../middleware/socketAuth.js';
import { eventBus } from '../services/eventBus.js';

function emitPayload(io, room, eventName, payload) {
  if (!room) return;
  io.to(room).emit(eventName, payload);
}

export function initializeSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  // Authenticate every incoming socket connection.
  io.use(socketAuth);

  io.on('connection', async (socket) => {
    const user = socket.data.user;

    // Automatically join the authenticated user's rooms.
    await socket.join(`user:${user.id}`);
    await socket.join(`role:${user.role}`);

    console.log(
      `Socket connected: ${socket.id} | User: ${user.id} | Role: ${user.role}`,
    );

    socket.on('disconnect', (reason) => {
      console.log(`Socket disconnected: ${socket.id} | Reason: ${reason}`);
    });
  });

  // Forward domain events emitted by backend modules to Socket.IO rooms.
  // event:<eventId> room joining is postponed until Event model/authorization exists,
  // so event-scoped forwarding is limited to safe server-known rooms for now.
  eventBus.on('cue.updated', (payload) => {
    emitPayload(io, 'role:organizer', 'cue.updated', payload);
    emitPayload(io, 'role:platform_admin', 'cue.updated', payload);
  });

  eventBus.on('notification.new', (payload) => {
    if (payload?.userId) {
      emitPayload(io, `user:${payload.userId}`, 'notification.new', payload);
      return;
    }
    if (payload?.role) {
      emitPayload(io, `role:${payload.role}`, 'notification.new', payload);
      return;
    }
    emitPayload(io, 'role:organizer', 'notification.new', payload);
  });

  return io;
}
