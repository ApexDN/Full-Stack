let ioInstance = null;

export function setIO(io) {
  ioInstance = io;
  return ioInstance;
}

export function getIO() {
  if (!ioInstance) {
    throw new Error('Socket.IO has not been initialized. Call setIO(io) during server startup.');
  }
  return ioInstance;
}

export function emitToRoom(room, eventName, payload) {
  return getIO().to(room).emit(eventName, payload);
}

export function emitToUser(userId, eventName, payload) {
  return emitToRoom(`user:${userId}`, eventName, payload);
}

export function emitToRole(role, eventName, payload) {
  return emitToRoom(`role:${role}`, eventName, payload);
}

export function emitToEvent(eventId, eventName, payload) {
  return emitToRoom(`event:${eventId}`, eventName, payload);
}
