import { Event } from '../models/Event.js';
import { eventAccessFilter, isValidEventId } from '../services/eventAccess.js';

/**
 * Register authorized event:<eventId> room join/leave handlers for a socket.
 * Clients only send an eventId; the server loads the Event and applies the same
 * access rules as the REST API before allowing membership.
 */
export function registerEventRooms(socket) {
  const joinedEventRooms = new Set();
  socket.data.eventRooms = joinedEventRooms;

  const respond = (ack, result) => {
    if (typeof ack === 'function') ack(result);
  };

  socket.on('room:join', async (payload, ack) => {
    const eventId = payload && typeof payload === 'object' ? payload.eventId : undefined;

    if (!isValidEventId(eventId)) {
      return respond(ack, { ok: false, error: 'Invalid event ID' });
    }

    try {
      const event = await Event.findOne({
        _id: eventId,
        ...eventAccessFilter(socket.data.user),
      });

      if (!event) {
        return respond(ack, { ok: false, error: 'Event not found or inaccessible' });
      }

      const room = `event:${eventId}`;
      await socket.join(room);
      joinedEventRooms.add(room);

      console.log(`Socket joined ${room} | User: ${socket.data.user.id}`);
      return respond(ack, { ok: true, eventId });
    } catch (error) {
      console.error(`Failed to join event room: ${error.message}`);
      return respond(ack, { ok: false, error: 'Unable to join event room' });
    }
  });

  socket.on('room:leave', async (payload, ack) => {
    const eventId = payload && typeof payload === 'object' ? payload.eventId : undefined;

    if (!isValidEventId(eventId)) {
      return respond(ack, { ok: false, error: 'Invalid event ID' });
    }

    const room = `event:${eventId}`;
    if (!joinedEventRooms.has(room)) {
      return respond(ack, { ok: false, error: 'Not a member of this event room' });
    }

    await socket.leave(room);
    joinedEventRooms.delete(room);
    return respond(ack, { ok: true, eventId });
  });

  socket.on('disconnect', () => {
    joinedEventRooms.clear();
  });
}
