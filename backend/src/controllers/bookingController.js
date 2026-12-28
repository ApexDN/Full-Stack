import mongoose from 'mongoose';
import { Booking, canTransition } from '../models/Booking.js';
import { Performer, toUtcDay } from '../models/Performer.js';
import { Event } from '../models/Event.js';
import { ok, fail } from '../utils/response.js';
import { emitDomain } from '../services/eventBus.js';
import { createCueForBooking, cancelCueForBooking, removeCue } from '../services/bookingCueService.js';

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
const EDITABLE = ['date', 'startTime', 'durationMin', 'fee', 'notes'];

class HttpError extends Error {
  constructor(status, message, errors = null) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Wraps a handler so thrown HttpErrors and validation errors become proper responses.
const handle = (fn) => async (req, res, next) => {
  try {
    return await fn(req, res);
  } catch (err) {
    if (err instanceof HttpError) return fail(res, err.message, err.status, err.errors);
    if (err instanceof mongoose.Error.ValidationError) {
      return fail(res, 'Validation failed', 400, Object.values(err.errors).map((e) => e.message));
    }
    return next(err);
  }
};

// The event must exist and belong to this organizer (platform admins can see all).
async function loadOwnedEvent(req) {
  const event = await Event.findById(req.params.eventId);
  if (!event) throw new HttpError(404, 'Event not found');
  if (req.user.role !== 'platform_admin' && String(event.organizerId) !== String(req.user._id)) {
    throw new HttpError(403, 'You do not have access to this event');
  }
  return event;
}

async function loadBooking(req) {
  if (!isValidId(req.params.id)) throw new HttpError(400, 'Invalid booking ID');
  const booking = await Booking.findOne({ _id: req.params.id, eventId: req.params.eventId });
  if (!booking) throw new HttpError(404, 'Booking not found');
  return booking;
}

const statusOn = (performer, key) =>
  performer.availability.find((s) => dayKey(s.date) === key)?.status || null;

function setDayStatus(performer, key, status) {
  const others = performer.availability.filter((s) => dayKey(s.date) !== key);
  performer.availability = status
    ? [...others, { date: new Date(`${key}T00:00:00.000Z`), status }].sort((a, b) => a.date - b.date)
    : others;
}

function announce(event, booking, action, user) {
  emitDomain('booking.updated', {
    eventId: String(booking.eventId),
    entityId: String(booking._id),
    organizerId: String(event.organizerId),
    userId: String(event.organizerId), // lets the shared bridge raise a notification for the organizer
    action,
    data: booking,
    actor: { userId: String(user._id), role: user.role }
  });
}

// GET /api/events/:eventId/bookings?status=
export const listBookings = handle(async (req, res) => {
  await loadOwnedEvent(req);
  const filter = { eventId: req.params.eventId };
  if (req.query.status) filter.status = req.query.status;
  const bookings = await Booking.find(filter).sort({ date: 1, startTime: 1 });
  return ok(res, bookings, 'Bookings retrieved');
});

// GET /api/bookings/mine (artist)
export const listMyBookings = handle(async (req, res) => {
  if (req.user.role !== 'artist' && req.user.role !== 'platform_admin') {
    throw new HttpError(403, 'Only artists can view their booking requests');
  }
  const performer = await Performer.findOne({ userId: req.user._id });
  if (!performer) return ok(res, [], 'No performer profile found');
  const filter = { performerId: performer._id };
  if (req.query.status) filter.status = req.query.status;
  const bookings = await Booking.find(filter).populate('eventId', 'title date startTime endTime venueId').sort({ date: 1, startTime: 1 });
  return ok(res, bookings, 'Bookings retrieved');
});

async function loadOwnedBookingForArtist(req) {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw new HttpError(404, 'Booking not found');
  if (req.user.role === 'platform_admin') return { booking, event: await Event.findById(booking.eventId) };
  const performer = await Performer.findOne({ userId: req.user._id });
  if (!performer || String(booking.performerId) !== String(performer._id)) {
    throw new HttpError(403, 'You do not have access to this booking');
  }
  const event = await Event.findById(booking.eventId);
  if (!event) throw new HttpError(404, 'Event not found');
  return { booking, event };
}

// PATCH /api/bookings/mine/:id/confirm
export const confirmMyBooking = handle(async (req, res) => {
  const { booking, event } = await loadOwnedBookingForArtist(req);
  if (!canTransition(booking.status, 'Confirmed')) {
    throw new HttpError(400, `A ${booking.status.toLowerCase()} booking cannot be confirmed`);
  }
  const performer = await Performer.findById(booking.performerId);
  if (!performer) throw new HttpError(404, 'Performer no longer exists');

  const key = dayKey(booking.date);
  const dayStatus = statusOn(performer, key);
  if (dayStatus === 'booked' || dayStatus === 'blocked') {
    throw new HttpError(409, `${performer.name} is not available on ${key} (${dayStatus})`);
  }

  booking.status = 'Confirmed';
  await booking.save();

  if (dayStatus !== 'booked') {
    setDayStatus(performer, key, 'booked');
    await performer.save();
  }

  try {
    await createCueForBooking({ booking, event, userId: req.user._id });
  } catch (e) {
    console.error('[booking] failed to create cue for confirmed booking:', e.message);
  }
  announce(event, booking, 'confirmed', req.user);
  return ok(res, booking, 'Booking confirmed');
});

// PATCH /api/bookings/mine/:id/cancel
export const cancelMyBooking = handle(async (req, res) => {
  const { booking, event } = await loadOwnedBookingForArtist(req);
  const previous = booking.status;
  if (!canTransition(booking.status, 'Cancelled')) {
    throw new HttpError(400, `A ${booking.status.toLowerCase()} booking cannot be cancelled`);
  }

  booking.status = 'Cancelled';
  await booking.save();

  if (previous === 'Confirmed') {
    try { await cancelCueForBooking(booking._id); }
    catch (e) { console.error('[booking] failed to cancel cue for cancelled booking:', e.message); }
  } else if (booking.cueId) {
    try { await removeCue(booking.cueId, booking.eventId); booking.cueId = null; await booking.save(); }
    catch (e) { console.error('[booking] failed to remove cue for cancelled booking:', e.message); }
  }

  if (previous === 'Confirmed') {
    const key = dayKey(booking.date);
    const stillConfirmed = await Booking.exists({
      performerId: booking.performerId,
      status: 'Confirmed',
      _id: { $ne: booking._id },
      date: { $gte: new Date(`${key}T00:00:00.000Z`), $lt: new Date(`${key}T23:59:59.999Z`) }
    });
    if (!stillConfirmed) {
      const performer = await Performer.findById(booking.performerId);
      if (performer && statusOn(performer, key) === 'booked') {
        setDayStatus(performer, key, null);
        await performer.save();
      }
    }
  }

  announce(event, booking, 'cancelled', req.user);
  return ok(res, booking, 'Booking cancelled');
});

// GET /api/events/:eventId/bookings/:id
export const getBooking = handle(async (req, res) => {
  await loadOwnedEvent(req);
  return ok(res, await loadBooking(req), 'Booking retrieved');
});

// POST /api/events/:eventId/bookings  { performerId, date?, startTime?, durationMin?, fee?, notes? }
export const createBooking = handle(async (req, res) => {
  const event = await loadOwnedEvent(req);
  const { performerId } = req.body || {};
  if (!isValidId(performerId)) throw new HttpError(400, 'A valid performerId is required');

  const performer = await Performer.findById(performerId);
  if (!performer) throw new HttpError(404, 'Performer not found');
  if (performer.listingStatus !== 'active') throw new HttpError(400, 'This performer is not currently listed');

  // Default to the event's own date and start time.
  const date = toUtcDay(req.body.date || event.date);
  if (!date) throw new HttpError(400, 'A booking date is required (the event has no date yet)');
  const startTime = req.body.startTime || event.startTime;
  if (!startTime) throw new HttpError(400, 'A start time (HH:mm) is required');

  const dayStatus = statusOn(performer, dayKey(date));
  if (dayStatus === 'booked' || dayStatus === 'blocked') {
    throw new HttpError(409, `${performer.name} is not available on ${dayKey(date)} (${dayStatus})`);
  }

  const booking = await Booking.create({
    eventId: event._id,
    performerId: performer._id,
    performerName: performer.name,
    performerEmail: performer.contactEmail,
    date,
    startTime,
    durationMin: req.body.durationMin,
    fee: req.body.fee ?? performer.feeMin,
    notes: req.body.notes,
    createdBy: req.user._id
  });

  announce(event, booking, 'created', req.user);
  return ok(res, booking, 'Booking created', 201);
});

// PUT /api/events/:eventId/bookings/:id — only while Pending
export const updateBooking = handle(async (req, res) => {
  const event = await loadOwnedEvent(req);
  const booking = await loadBooking(req);
  if (booking.status !== 'Pending') {
    throw new HttpError(400, `A ${booking.status.toLowerCase()} booking cannot be edited`);
  }

  for (const key of EDITABLE) {
    if (req.body?.[key] === undefined) continue;
    if (key === 'date') {
      const day = toUtcDay(req.body.date);
      if (!day) throw new HttpError(400, 'date must be a valid date');
      booking.date = day;
    } else {
      booking[key] = req.body[key];
    }
  }
  await booking.save();

  announce(event, booking, 'updated', req.user);
  return ok(res, booking, 'Booking updated');
});

// PATCH /api/events/:eventId/bookings/:id/confirm
export const confirmBooking = handle(async (req, res) => {
  const event = await loadOwnedEvent(req);
  const booking = await loadBooking(req);
  if (!canTransition(booking.status, 'Confirmed')) {
    throw new HttpError(400, `Cannot confirm a ${booking.status.toLowerCase()} booking`);
  }

  const performer = await Performer.findById(booking.performerId);
  if (!performer) throw new HttpError(404, 'The booked performer no longer exists');

  const key = dayKey(booking.date);
  const clash = await Booking.findOne({
    _id: { $ne: booking._id },
    performerId: booking.performerId,
    date: booking.date,
    status: 'Confirmed'
  });
  const dayStatus = statusOn(performer, key);
  if (clash || dayStatus === 'booked' || dayStatus === 'blocked') {
    throw new HttpError(409, `${performer.name} is already ${dayStatus || 'booked'} on ${key}`);
  }

  // 1) mark the performer's day as booked
  setDayStatus(performer, key, 'booked');
  await performer.save();

  // 2) create Dulan's stage cue; undo step 1 if it fails
  let cue;
  try {
    cue = await createCueForBooking(booking);
  } catch (err) {
    setDayStatus(performer, key, dayStatus);
    await performer.save();
    throw err;
  }

  // 3) confirm the booking; undo steps 1-2 if it fails
  try {
    booking.status = 'Confirmed';
    booking.confirmedAt = new Date();
    booking.cueId = cue._id;
    await booking.save();
  } catch (err) {
    await removeCue(cue._id);
    setDayStatus(performer, key, dayStatus);
    await performer.save();
    throw err;
  }

  announce(event, booking, 'confirmed', req.user);
  return ok(res, { booking, cue }, 'Booking confirmed and added to the run sheet');
});

// PATCH /api/events/:eventId/bookings/:id/cancel  { reason? }
export const cancelBooking = handle(async (req, res) => {
  const event = await loadOwnedEvent(req);
  const booking = await loadBooking(req);
  if (!canTransition(booking.status, 'Cancelled')) {
    throw new HttpError(400, `Cannot cancel a ${booking.status.toLowerCase()} booking`);
  }

  const wasConfirmed = booking.status === 'Confirmed';
  booking.status = 'Cancelled';
  booking.cancelledAt = new Date();
  booking.cancelReason = req.body?.reason || '';
  await booking.save();

  if (wasConfirmed) {
    // Free the performer's day unless another confirmed booking still needs it.
    const stillBooked = await Booking.exists({
      performerId: booking.performerId,
      date: booking.date,
      status: 'Confirmed'
    });
    const performer = await Performer.findById(booking.performerId);
    const key = dayKey(booking.date);
    if (performer && !stillBooked && statusOn(performer, key) === 'booked') {
      setDayStatus(performer, key, 'available');
      await performer.save();
    }
    await cancelCueForBooking(booking);
  }

  announce(event, booking, 'cancelled', req.user);
  return ok(res, booking, 'Booking cancelled');
});

// DELETE /api/events/:eventId/bookings/:id — Pending or Cancelled only
export const deleteBooking = handle(async (req, res) => {
  const event = await loadOwnedEvent(req);
  const booking = await loadBooking(req);
  if (booking.status === 'Confirmed') {
    throw new HttpError(400, 'Cancel a confirmed booking before deleting it');
  }
  await booking.deleteOne();
  announce(event, booking, 'deleted', req.user);
  return ok(res, {}, 'Booking deleted');
});
