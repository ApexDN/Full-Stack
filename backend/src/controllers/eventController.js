import mongoose from 'mongoose';
import { Event, isDateOnly, publishErrors } from '../models/Event.js';
import { Hotel } from '../models/Hotel.js';
import { Menu } from '../models/Menu.js';
import { ok, fail } from '../utils/response.js';
import { eventBus } from '../services/eventBus.js';
import { eventAccessFilter } from '../services/eventAccess.js';

// Fields organizers are allowed to edit
const editableFields = [
  'title',
  'description',
  'category',
  'date',
  'startTime',
  'endTime',
  'venueId',
  'venueType',
  'hallId',
  'menuId',
  'guestCount'
];

// Validate MongoDB ObjectId
const isValidId = (id) =>
  typeof id === 'string' &&
  /^[0-9a-fA-F]{24}$/.test(id);

// Generate an error with an HTTP status
function bad(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

// Validate incoming event data
function eventChanges(body = {}) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    bad('Expected an event object');
  }

  const changes = {};

  for (const key of Object.keys(body)) {
    if (!editableFields.includes(key)) {
      bad('Field is not editable: ' + key);
    }

    const value = body[key];

    if ([
      'title',
      'description',
      'category',
      'startTime',
      'endTime'
    ].includes(key)) {

      if (typeof value !== 'string') {
        bad(key + ' must be a string');
      }

      changes[key] = value.trim();

    } else if (key === 'date') {

      if (value !== null && !isDateOnly(value)) {
        bad('Date must use YYYY-MM-DD');
      }

      changes[key] = value === null
        ? null
        : new Date(value + 'T00:00:00.000Z');

    } else if (key === 'venueType') {

      if (value !== null && !['hotel', 'own'].includes(value)) {
        bad('venueType must be hotel or own');
      }

      changes[key] = value;

    } else if (key.endsWith('Id')) {

      if (value !== null && !isValidId(value)) {
        bad(key + ' must be a valid ObjectId');
      }

      changes[key] = value;

    } else {

      if (
        value !== null &&
        (!Number.isSafeInteger(value) || value < 1)
      ) {
        bad('Guest count must be a positive whole number');
      }

      changes[key] = value;
    }
  }

  return changes;
}

// Validate venue, hall and menu selection
async function validateVenue(event) {

  if (!event.venueId) {
    if (event.hallId || event.menuId) {
      bad('Select a venue before selecting a hall or menu');
    }

    if (event.venueType === 'hotel') {
      bad('Select a hotel venue');
    }

    return;
  }

  if (event.venueType === 'own') {
    bad('Own-place events cannot be linked to a hotel');
  }

  const hotel = await Hotel.findById(event.venueId);

  if (!hotel) {
    bad('Selected venue does not exist');
  }

  if (event.hallId) {

    const hall = hotel.halls.id(event.hallId);

    if (!hall) {
      bad('Selected hall does not belong to this venue');
    }

    if (
      hall.capacity &&
      event.guestCount > hall.capacity
    ) {
      bad('Guest count exceeds hall capacity');
    }
  }

  if (event.menuId) {

    const menu = await Menu.exists({
      _id: event.menuId,
      hotelId: hotel._id
    });

    if (!menu) {
      bad('Selected menu does not belong to this venue');
    }
  }
}

// Restrict access according to user role (shared with Socket.IO room auth)
const scopedFilter = (user) => eventAccessFilter(user);

// Find an event that the user is authorized to access
async function accessibleEvent(req) {

  if (!isValidId(req.params.id)) {
    bad('Invalid event ID');
  }

  const event = await Event.findOne({
    ...scopedFilter(req.user),
    $and: [{ _id: req.params.id }]
  });

  if (!event) {
    bad('Event not found or inaccessible', 404);
  }

  return event;
}

// Emit real-time event updates
function emitEvent(event, req, action) {

  const eventId = event._id.toString();

  eventBus.emit('event.updated', {
    eventId,
    entityId: eventId,
    action,

    data: {
      _id: eventId,
      title: event.title,
      status: event.status,
      moderationStatus: event.moderationStatus
    },

    organizerId: event.organizerId.toString(),

    actor: {
      userId: req.user._id.toString(),
      role: req.user.role
    },

    timestamp: new Date().toISOString()
  });
}

// Shared error handler
const handle = (fn) => async (req, res, next) => {

  try {

    return await fn(req, res);

  } catch (error) {

    if (error.status) {
      return fail(
        res,
        error.message,
        error.status
      );
    }

    if (
      error instanceof mongoose.Error.ValidationError ||
      error instanceof mongoose.Error.CastError
    ) {
      return fail(res, error.message, 400);
    }

    if (error instanceof mongoose.Error.VersionError) {
      return fail(
        res,
        'Event changed; reload and retry',
        409
      );
    }

    return next(error);
  }
};

// CREATE — Create a new event draft
export const createEvent = handle(async (req, res) => {

  const event = new Event({
    ...eventChanges(req.body),
    organizerId: req.user._id
  });

  if (!event.venueType && event.venueId) {
    event.venueType = 'hotel';
  }

  await validateVenue(event);
  await event.save();

  emitEvent(event, req, 'created');

  return ok(
    res,
    event,
    'Draft created',
    201
  );
});

// READ — Get all accessible events
export const listEvents = handle(async (req, res) => {

  const events = await Event.find(
    scopedFilter(req.user)
  ).sort({
    date: 1,
    createdAt: -1
  });

  return ok(res, events);
});

// READ — Get an individual event
export const getEvent = handle(async (req, res) => {

  const event = await accessibleEvent(req);

  return ok(res, event);
});

// UPDATE — Update an existing event
export const updateEvent = handle(async (req, res) => {

  const event = await accessibleEvent(req);

  if (['completed', 'cancelled'].includes(event.status)) {
    bad('This event is closed', 409);
  }

  const changes = eventChanges(req.body);

  // The venue chosen at creation stays fixed for the event's entire lifetime
  if (event.venueId || event.venueType) {
    const venueChanged =
      ('venueId' in changes &&
        String(changes.venueId || null) !== String(event.venueId || null)) ||
      ('venueType' in changes &&
        changes.venueType !== (event.venueType || 'hotel'));

    if (venueChanged) {
      bad('Venue cannot be changed after the event is created', 409);
    }
  }

  event.set(changes);

  if (!event.venueType && event.venueId) {
    event.venueType = 'hotel';
  }

  await validateVenue(event);
  await event.save();

  emitEvent(event, req, 'updated');

  return ok(res, event, 'Event updated');
});

// DELETE — Delete a draft event
export const deleteEvent = handle(async (req, res) => {

  const event = await accessibleEvent(req);

  if (event.status !== 'draft') {
    bad('Only draft events can be deleted', 409);
  }

  await event.deleteOne();

  emitEvent(event, req, 'deleted');

  return ok(res, null, 'Draft deleted');
});

// PUBLISH — Publish a completed event draft
export const publishEvent = handle(async (req, res) => {

  const event = await accessibleEvent(req);

  // Only draft events can be published
  if (event.status !== 'draft') {
    bad('Only draft events can be published', 409);
  }

  // Prevent publishing a blocked event
  if (
    ['rejected', 'suspended'].includes(
      event.moderationStatus
    )
  ) {
    bad('Event is blocked by moderation', 409);
  }

  // Validate all required event information
  const errors = publishErrors(event);

  if (errors.length > 0) {
    return fail(
      res,
      'Complete all required event details before publishing',
      400,
      errors
    );
  }

  // Validate venue and menu
  await validateVenue(event);

  // Update event status
  event.status = 'published';

  await event.save();

  // Trigger real-time update
  emitEvent(event, req, 'status_changed');

  return ok(
    res,
    event,
    'Event published successfully'
  );
});

// Detect overlapping events
export function markCalendarConflicts(events) {

  return events.map((event) => {

    const conflicts = events.filter((other) =>

      String(other._id) !== String(event._id) &&

      event.status !== 'cancelled' &&
      other.status !== 'cancelled' &&

      event.date &&
      other.date &&

      String(event.date) === String(other.date) &&

      event.startTime &&
      event.endTime &&
      other.startTime &&
      other.endTime &&

      event.startTime < other.endTime &&
      other.startTime < event.endTime &&

      (
        String(event.organizerId) ===
        String(other.organizerId) ||

        (
          event.venueId &&
          other.venueId &&

          String(event.venueId) ===
          String(other.venueId) &&

          (
            !event.hallId ||
            !other.hallId ||

            String(event.hallId) ===
            String(other.hallId)
          )
        )
      )

    ).map((other) => String(other._id));

    return {
      ...event,
      hasConflict: conflicts.length > 0,
      conflictIds: conflicts
    };
  });
}

// Retrieve calendar events within a selected date range
export const calendarEvents = handle(async (req, res) => {

  const { from, to } = req.query;

  // Validate date range
  if (
    !isDateOnly(from) ||
    !isDateOnly(to) ||
    from > to
  ) {
    bad('Use valid from/to dates in YYYY-MM-DD order');
  }

  const start = new Date(
    from + 'T00:00:00.000Z'
  );

  const end = new Date(
    to + 'T00:00:00.000Z'
  );

  // Limit excessively large calendar queries
  if ((end - start) / 86400000 > 366) {
    bad('Calendar range must not exceed 366 days');
  }

  const events = await Event.find({

    ...scopedFilter(req.user),

    date: {
      $gte: start,
      $lte: end
    }

  }).sort({
    date: 1,
    startTime: 1
  }).lean();

  return ok(
    res,
    markCalendarConflicts(events),
    'Calendar events retrieved successfully'
  );
});

// Public event visibility rules
const publicFilter = {
  status: 'published',
  moderationStatus: {
    $nin: ['rejected', 'suspended']
  }
};

// Fields that are safe to display publicly
const publicFields =
  'title description category date startTime endTime venueId venueType hallId guestCount status';

// PUBLIC — Retrieve all published events
export const listPublicEvents = handle(async (req, res) => {

  const events = await Event.find(publicFilter)

    .select(publicFields)

    .populate('venueId', 'name location')

    .sort({
      date: 1,
      startTime: 1
    })

    .lean();

  return ok(
    res,
    events,
    'Public events retrieved successfully'
  );
});

// PUBLIC — Retrieve individual published event
export const getPublicEvent = handle(async (req, res) => {

  if (!isValidId(req.params.id)) {
    bad('Invalid event ID');
  }

  const event = await Event.findOne({

    _id: req.params.id,
    ...publicFilter

  })

    .select(publicFields)

    .populate('venueId', 'name location')

    .lean();

  if (!event) {
    return fail(res, 'Event not found', 404);
  }

  return ok(
    res,
    event,
    'Public event retrieved successfully'
  );
});

// Update event lifecycle status
export const changeStatus = handle(async (req, res) => {

  const event = await accessibleEvent(req);

  const { status } = req.body;

  // Validate the requested status
  if (!['completed', 'cancelled'].includes(status)) {
    bad('Status must be completed or cancelled');
  }

  // Only published events can be completed or cancelled
  if (event.status !== 'published') {
    bad('Only published events can be closed', 409);
  }

  event.status = status;

  await event.save();

  emitEvent(event, req, 'status_changed');

  return ok(
    res,
    event,
    'Event status updated successfully'
  );
});

// ADMIN — Moderate an event
export const moderateEvent = handle(async (req, res) => {

  const event = await accessibleEvent(req);

  const { moderationStatus } = req.body;

  // Validate the moderation decision
  if (![
    'approved',
    'rejected',
    'suspended'
  ].includes(moderationStatus)) {

    bad(
      'Moderation must be approved, rejected or suspended'
    );
  }

  event.moderationStatus = moderationStatus;

  await event.save();

  emitEvent(event, req, 'status_changed');

  return ok(
    res,
    event,
    'Event moderation updated successfully'
  );
});