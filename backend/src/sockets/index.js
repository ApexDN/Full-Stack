import { Server } from 'socket.io';
import { socketAuth } from '../middleware/socketAuth.js';
import { eventBus } from '../services/eventBus.js';

function emitPayload(io, room, eventName, payload) {
  if (!room) return;
  io.to(room).emit(eventName, payload);
}

function normalizeDomainPayload(payload) {
  const source = payload && typeof payload === 'object' ? payload : {};
  return {
    ...source,
    action: source.action || 'updated',
    timestamp: source.timestamp || new Date().toISOString(),
  };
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
  // so forwarding uses safe server-known role/user rooms for now.
  eventBus.on('cue.updated', (payload) => {
    const normalized = normalizeDomainPayload(payload);
    emitPayload(io, 'role:organizer', 'cue.updated', normalized);
    emitPayload(io, 'role:platform_admin', 'cue.updated', normalized);
  });
  
  // Yenara — Event real-time updates
eventBus.on('event.updated', (payload) => {

  const normalized = normalizeDomainPayload(payload);

  if (normalized.organizerId) {

    io.to(`user:${normalized.organizerId}`)
      .to('role:platform_admin')
      .emit('event.updated', normalized);

  } else {

    emitPayload(
      io,
      'role:platform_admin',
      'event.updated',
      normalized
    );

  }
});

  // Chamika — performer booking updates go to the event's organizer and admins.
  eventBus.on('booking.updated', (payload) => {
    const normalized = normalizeDomainPayload(payload);
    if (normalized.organizerId) {
      emitPayload(io, `user:${normalized.organizerId}`, 'booking.updated', normalized);
    }
    emitPayload(io, 'role:platform_admin', 'booking.updated', normalized);
  });

  eventBus.on('notification.new', (payload) => {
    const normalized = normalizeDomainPayload(payload);

    if (normalized.userId) {
      emitPayload(io, `user:${normalized.userId}`, 'notification.new', normalized);
      return;
    }
    if (normalized.role) {
      emitPayload(io, `role:${normalized.role}`, 'notification.new', normalized);
    }
  });

  return io;
}
