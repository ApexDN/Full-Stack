import mongoose from 'mongoose';
import { Hotel } from '../models/Hotel.js';
import { Layout } from '../models/Layout.js';
import { LayoutHandoffRequest } from '../models/LayoutHandoffRequest.js';
import { User } from '../models/User.js';
import { eventBus } from '../services/eventBus.js';
import { isValidEventId } from '../services/eventAccess.js';
import { ok, fail } from '../utils/response.js';

function bad(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

const handle = (fn) => async (req, res) => {
  try {
    return await fn(req, res);
  } catch (err) {
    if (err.status) return fail(res, err.message, err.status);
    if (
      err instanceof mongoose.Error.ValidationError ||
      err instanceof mongoose.Error.CastError
    ) {
      return fail(res, err.message, 400);
    }
    return fail(res, err.message, 500);
  }
};

function ensureHotelAdminOwnsHotel(req, hotelId) {
  if (req.user.role !== 'hotel_admin') {
    bad('You do not have permission to perform this action', 403);
  }
  if (!req.user.hotelId || String(req.user.hotelId) !== String(hotelId)) {
    bad('You do not have access to this hotel', 403);
  }
}

function summarizeRequest(doc) {
  const event = doc.eventId && typeof doc.eventId === 'object' ? doc.eventId : null;
  const organizer = doc.organizerId && typeof doc.organizerId === 'object' ? doc.organizerId : null;
  const hotel = doc.hotelId && typeof doc.hotelId === 'object' ? doc.hotelId : null;
  return {
    _id: String(doc._id),
    eventId: String(event?._id || doc.eventId),
    eventTitle: event?.title || '',
    eventDate: event?.date || null,
    guestCount: event?.guestCount ?? null,
    layoutId: doc.layoutId ? String(doc.layoutId) : null,
    hotelId: String(hotel?._id || doc.hotelId),
    hotelName: hotel?.name || '',
    hallId: doc.hallId ? String(doc.hallId) : null,
    organizerId: String(organizer?._id || doc.organizerId),
    organizerName: organizer?.name || '',
    organizerEmail: organizer?.email || '',
    status: doc.status,
    note: doc.note || '',
    requestedAt: doc.requestedAt,
    respondedAt: doc.respondedAt,
    respondedBy: doc.respondedBy ? String(doc.respondedBy) : null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

const createRequest = handle(async (req, res) => {
  if (req.user.role !== 'organizer') {
    return fail(res, 'Only organizers can send handoff requests', 403);
  }

  const event = req.event;
  if (String(event.organizerId) !== String(req.user._id)) {
    return fail(res, 'You do not have permission to send this handoff request', 403);
  }
  if (!event.venueId) {
    return fail(res, 'Event has no hotel venue to hand off to', 400);
  }

  const hotel = await Hotel.findById(event.venueId).select('_id name halls');
  if (!hotel) return fail(res, 'Event venue was not found', 404);

  const hallId = event.hallId ? String(event.hallId) : null;
  if (hallId && !hotel.halls.id(hallId)) {
    return fail(res, 'Selected hall does not belong to this hotel', 400);
  }

  const layout = await Layout.findOne({ eventId: event._id }).sort({ createdAt: -1 });
  if (!layout || !Array.isArray(layout.items) || layout.items.length === 0) {
    return fail(res, 'Save a non-empty event layout before sending a handoff request', 400);
  }

  const duplicate = await LayoutHandoffRequest.findOne({
    eventId: event._id,
    hotelId: hotel._id,
    hallId: event.hallId || null,
    status: 'pending',
  });
  if (duplicate) {
    return fail(res, 'A pending handoff request already exists for this event hall', 409);
  }

  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 500) : '';
  const requestDoc = await LayoutHandoffRequest.create({
    eventId: event._id,
    layoutId: layout._id,
    hotelId: hotel._id,
    hallId: event.hallId || null,
    organizerId: req.user._id,
    status: 'pending',
    note,
    requestedAt: new Date(),
  });

  const summary = summarizeRequest({
    ...requestDoc.toObject(),
    eventId: { _id: event._id, title: event.title, date: event.date, guestCount: event.guestCount },
    hotelId: { _id: hotel._id, name: hotel.name },
    organizerId: { _id: req.user._id, name: req.user.name, email: req.user.email },
  });

  const recipients = await User.find({
    role: 'hotel_admin',
    hotelId: hotel._id,
    isActive: true,
  }).select('_id');

  eventBus.emit('layout.handoff.requested', {
    eventId: String(event._id),
    entityId: String(requestDoc._id),
    hotelId: String(hotel._id),
    organizerId: String(req.user._id),
    recipientUserIds: recipients.map((u) => String(u._id)),
    action: 'requested',
    data: summary,
    actor: { userId: String(req.user._id), role: req.user.role },
    timestamp: new Date().toISOString(),
  });

  return ok(res, summary, 'Handoff request sent to hotel', 201);
});

const listForHotel = handle(async (req, res) => {
  if (req.user.role !== 'hotel_admin') {
    return fail(res, 'You do not have permission to perform this action', 403);
  }
  if (!req.user.hotelId || !isValidEventId(String(req.user.hotelId))) {
    return fail(res, 'No hotel is assigned to this account', 404);
  }
  const hotelId = String(req.user.hotelId);

  const filter = { hotelId };
  if (req.query.status) {
    const statuses = String(req.query.status).split(',').map((s) => s.trim()).filter(Boolean);
    const allowed = ['pending', 'accepted', 'rejected'];
    if (statuses.length === 0 || statuses.some((s) => !allowed.includes(s))) {
      return fail(res, 'Invalid status filter', 400);
    }
    filter.status = { $in: statuses };
  }

  const docs = await LayoutHandoffRequest.find(filter)
    .sort({ requestedAt: -1, createdAt: -1 })
    .populate('eventId', 'title date guestCount')
    .populate('organizerId', 'name email')
    .populate('hotelId', 'name');

  return ok(res, docs.map(summarizeRequest), 'Handoff requests retrieved');
});

const listForEvent = handle(async (req, res) => {
  const event = req.event;
  if (req.user.role === 'organizer' && String(event.organizerId) !== String(req.user._id)) {
    return fail(res, 'Event not found or inaccessible', 404);
  }

  const docs = await LayoutHandoffRequest.find({ eventId: event._id })
    .sort({ requestedAt: -1, createdAt: -1 })
    .populate('eventId', 'title date guestCount')
    .populate('organizerId', 'name email')
    .populate('hotelId', 'name');
  return ok(res, docs.map(summarizeRequest), 'Event handoff requests retrieved');
});

async function respondToRequest(req, res, nextStatus) {
  const { id } = req.params;
  if (!isValidEventId(id)) return fail(res, 'Invalid handoff request ID', 400);

  const doc = await LayoutHandoffRequest.findById(id)
    .populate('eventId', 'title date guestCount organizerId venueId')
    .populate('organizerId', 'name email')
    .populate('hotelId', 'name');
  if (!doc) return fail(res, 'Handoff request not found', 404);

  ensureHotelAdminOwnsHotel(req, doc.hotelId?._id || doc.hotelId);

  if (doc.status !== 'pending') {
    return fail(res, `Handoff request has already been ${doc.status}`, 409);
  }

  doc.status = nextStatus;
  doc.respondedAt = new Date();
  doc.respondedBy = req.user._id;
  await doc.save();

  const summary = summarizeRequest(doc);
  eventBus.emit('layout.handoff.responded', {
    eventId: String(doc.eventId?._id || doc.eventId),
    entityId: String(doc._id),
    hotelId: String(doc.hotelId?._id || doc.hotelId),
    organizerId: String(doc.organizerId?._id || doc.organizerId),
    action: nextStatus,
    data: summary,
    actor: { userId: String(req.user._id), role: req.user.role },
    timestamp: new Date().toISOString(),
  });

  // User-targeted notification for the organizer feed (existing notification pattern).
  eventBus.emit('notification.new', {
    userId: String(doc.organizerId?._id || doc.organizerId),
    eventId: String(doc.eventId?._id || doc.eventId),
    type: 'layout-handoff',
    action: nextStatus,
    title: summary.eventTitle || 'Layout handoff',
    message: `Your layout handoff request for "${summary.eventTitle || 'your event'}" was ${nextStatus}.`,
  });

  return ok(res, summary, `Handoff request ${nextStatus}`);
}

const acceptRequest = handle((req, res) => respondToRequest(req, res, 'accepted'));
const rejectRequest = handle((req, res) => respondToRequest(req, res, 'rejected'));

export const layoutHandoffController = {
  createRequest,
  listForHotel,
  listForEvent,
  acceptRequest,
  rejectRequest,
};
