import { Event } from '../models/Event.js';
import { eventAccessFilter, isValidEventId } from '../services/eventAccess.js';
import { fail } from '../utils/response.js';

/**
 * Verify that the authenticated user can access req.params.eventId using the
 * same Event permissions as GET /api/events/:id and Socket.IO room joining.
 */
export async function requireEventAccess(req, res, next) {
  const eventId = req.params.eventId;

  if (!isValidEventId(eventId)) {
    return fail(res, 'Invalid event ID', 400);
  }

  try {
    const event = await Event.findOne({
      _id: eventId,
      ...eventAccessFilter(req.user),
    });

    if (!event) {
      return fail(res, 'Event not found or inaccessible', 404);
    }

    req.event = event;
    return next();
  } catch (err) {
    return fail(res, err.message, 500);
  }
}
