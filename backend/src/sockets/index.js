import { Server } from 'socket.io';
import { socketAuth } from '../middleware/socketAuth.js';
import { eventBus } from '../services/eventBus.js';
import { isValidEventId } from '../services/eventAccess.js';
import { ROLES } from '../models/User.js';
import { registerEventRooms } from './eventRooms.js';

function normalizeDomainPayload(payload) {
  const source = payload && typeof payload === 'object' ? payload : {};
  return {
    ...source,
    action: source.action || 'updated',
    timestamp: source.timestamp || new Date().toISOString(),
  };
}

// Chain rooms on one broadcast so sockets in multiple target rooms get one copy.
function emitToRooms(io, rooms, eventName, payload) {
  const targets = [...new Set(rooms.filter(Boolean))];
  if (targets.length === 0) return;

  let broadcast = io;
  for (const room of targets) {
    broadcast = broadcast.to(room);
  }
  broadcast.emit(eventName, payload);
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
    registerEventRooms(socket);

    console.log(
      `Socket connected: ${socket.id} | User: ${user.id} | Role: ${user.role}`,
    );

    socket.on('disconnect', (reason) => {
      console.log(`Socket disconnected: ${socket.id} | Reason: ${reason}`);
    });
  });

  // Forward domain events emitted by backend modules to authorized rooms.
  eventBus.on('cue.updated', (payload) => {
    const normalized = normalizeDomainPayload(payload);
    // Cue details are event-scoped: only server-authorized event room members.
    const rooms = isValidEventId(normalized.eventId)
      ? [`event:${normalized.eventId}`]
      : [];
    emitToRooms(io, rooms, 'cue.updated', normalized);
  });

  // Yenara — Event real-time updates
  eventBus.on('event.updated', (payload) => {
    const normalized = normalizeDomainPayload(payload);
    const rooms = ['role:platform_admin'];

    if (isValidEventId(normalized.organizerId)) {
      rooms.push(`user:${normalized.organizerId}`);
    }
    if (isValidEventId(normalized.eventId)) {
      rooms.push(`event:${normalized.eventId}`);
    }

    emitToRooms(io, rooms, 'event.updated', normalized);
  });

  eventBus.on('layout.sent', (payload) => {
    const normalized = normalizeDomainPayload(payload);
    if (!isValidEventId(normalized.eventId)) return;

    const eventRoom = `event:${normalized.eventId}`;
    emitToRooms(io, [eventRoom], 'layout.sent', normalized);

    // Also reach hotel admins assigned to the venue by the server, even if
    // they have not joined the event room. Never notify other hotels.
    if (isValidEventId(normalized.venueId)) {
      const roomSockets = io.sockets.adapter.rooms.get(eventRoom) || new Set();
      for (const socket of io.sockets.sockets.values()) {
        const user = socket.data.user;
        if (
          user?.role === 'hotel_admin' &&
          user.hotelId === String(normalized.venueId) &&
          !roomSockets.has(socket.id)
        ) {
          socket.emit('layout.sent', normalized);
        }
      }
    }
  });

  // Dewmith — organizer requests hotel layout handoff review.
  eventBus.on('layout.handoff.requested', (payload) => {
    const normalized = normalizeDomainPayload(payload);
    if (!isValidEventId(normalized.eventId) || !isValidEventId(normalized.hotelId)) return;

    const rooms = [`event:${normalized.eventId}`];
    const recipientIds = Array.isArray(normalized.recipientUserIds)
      ? normalized.recipientUserIds.filter((id) => isValidEventId(String(id)))
      : [];
    for (const userId of recipientIds) rooms.push(`user:${userId}`);
    emitToRooms(io, rooms, 'layout.handoff.requested', normalized);
  });

  // Dewmith — hotel admin accepted/rejected handoff request; notify organizer.
  eventBus.on('layout.handoff.responded', (payload) => {
    const normalized = normalizeDomainPayload(payload);
    if (!isValidEventId(normalized.eventId) || !isValidEventId(normalized.organizerId)) return;

    const rooms = [`user:${normalized.organizerId}`, `event:${normalized.eventId}`];
    emitToRooms(io, rooms, 'layout.handoff.responded', normalized);
  });

  // Chamika — performer booking updates go to the event's organizer, platform
  // admins, and members of the server-authorized event room.
  eventBus.on('booking.updated', (payload) => {
    const normalized = normalizeDomainPayload(payload);
    const rooms = ['role:platform_admin'];

    if (isValidEventId(normalized.organizerId)) {
      rooms.push(`user:${normalized.organizerId}`);
    }
    if (isValidEventId(normalized.eventId)) {
      rooms.push(`event:${normalized.eventId}`);
    }

    emitToRooms(io, rooms, 'booking.updated', normalized);
  });

    // Udara — ticket sales and gate check-ins go to the event room (live counts)
  eventBus.on('ticket.updated', (payload) => {
    const normalized = normalizeDomainPayload(payload);
    const rooms = isValidEventId(normalized.eventId)
      ? [`event:${normalized.eventId}`]
      : [];
    emitToRooms(io, rooms, 'ticket.updated', normalized);
  });

  eventBus.on('notification.new', (payload) => {
    const normalized = normalizeDomainPayload(payload);

    if (isValidEventId(normalized.userId)) {
      emitToRooms(io, [`user:${normalized.userId}`], 'notification.new', normalized);
      return;
    }
    if (ROLES.includes(normalized.role)) {
      emitToRooms(io, [`role:${normalized.role}`], 'notification.new', normalized);
    }
  });

  return io;
}
