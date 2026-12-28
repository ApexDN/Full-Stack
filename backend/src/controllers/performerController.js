import mongoose from 'mongoose';
import { Performer, AVAILABILITY_STATUSES, toUtcDay } from '../models/Performer.js';
import { Event } from '../models/Event.js';
import { ok, fail } from '../utils/response.js';
import { rankPerformers } from '../services/performerSuggestion.js';

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Fields a client may set. Anything else (createdBy, _id, timestamps) is ignored.
const EDITABLE = [
  'name', 'category', 'genre', 'description', 'feeMin', 'feeMax', 'rating',
  'contactEmail', 'contactPhone', 'imageUrl', 'sampleLinks', 'maxAudience',
  'listingStatus', 'availability'
];

const pick = (body = {}) =>
  Object.fromEntries(EDITABLE.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Members may change only performers they created; platform admins may change any.
const canModify = (user, performer) =>
  user.role === 'platform_admin' || String(performer.createdBy) === String(user._id);

const validationFail = (res, err) => {
  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(err.errors).map((e) => e.message);
    return fail(res, 'Validation failed', 400, errors);
  }
  return null;
};

// GET /api/performers?category=&search=&status=&availableOn=YYYY-MM-DD
export const getPerformers = async (req, res, next) => {
  try {
    const { category, search, status, availableOn } = req.query;

    // Role-based performer filtering
    const userRole = req.user?.role;
    if (userRole === 'organizer' || userRole === 'artist' || userRole === 'hotel_admin') {
      // These roles can only see performers they created
      const userId = new mongoose.Types.ObjectId(req.user._id);
      let performers = await Performer.find({ createdBy: userId }).sort({ rating: -1, name: 1 });

      // Apply optional filters (category, search, status)
      const { category, search, status } = req.query;
      if (category) {
        performers = performers.filter((p) => p.category === category);
      }
      if (search) {
        const regex = new RegExp(search, 'i');
        performers = performers.filter((p) => regex.test(p.name));
      }
      if (status) {
        performers = performers.filter((p) => p.listingStatus === status);
      }

      if (availableOn) {
        const day = toUtcDay(availableOn);
        if (!day) return fail(res, 'availableOn must be a valid date', 400);
        const key = day.toISOString().slice(0, 10);
        performers = performers.filter((p) => !p.availability.some(
          (s) => s.date.toISOString().slice(0, 10) === key && s.status !== 'available'
        ));
      }

      return ok(res, performers, 'Performers retrieved');
    } else {
      // Member / general user: see all performers, with optional filters
      let performers = await Performer.find({});

      if (category) {
        performers = performers.filter((p) => p.category === category);
      }
      if (status) {
        performers = performers.filter((p) => p.listingStatus === status);
      }
      if (search) {
        const regex = new RegExp(search, 'i');
        performers = performers.filter((p) => regex.test(p.name));
      }

      if (availableOn) {
        const day = toUtcDay(availableOn);
        if (!day) return fail(res, 'availableOn must be a valid date', 400);
        const key = day.toISOString().slice(0, 10);
        performers = performers.filter((p) => !p.availability.some(
          (s) => s.date.toISOString().slice(0, 10) === key && s.status !== 'available'
        ));
      }
    }

    return ok(res, performers, 'Performers retrieved');
  } catch (err) { return next(err); }
};

// GET /api/performers/:id
export const getPerformerById = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 'Invalid performer ID', 400);
    const performer = await Performer.findById(req.params.id);
    if (!performer) return fail(res, 'Performer not found', 404);
    return ok(res, performer, 'Performer retrieved');
  } catch (err) { return next(err); }
};

// POST /api/performers
export const createPerformer = async (req, res, next) => {
  try {
    const performer = await Performer.create({ ...pick(req.body), createdBy: req.user._id });
    return ok(res, performer, 'Performer created', 201);
  } catch (err) { return validationFail(res, err) || next(err); }
};

// PUT /api/performers/:id
export const updatePerformer = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 'Invalid performer ID', 400);
    const performer = await Performer.findById(req.params.id);
    if (!performer) return fail(res, 'Performer not found', 404);
    if (!canModify(req.user, performer)) return fail(res, 'You can only edit performers you created', 403);

    performer.set(pick(req.body));
    await performer.save(); // save() runs the fee and availability checks in the model
    return ok(res, performer, 'Performer updated');
  } catch (err) { return validationFail(res, err) || next(err); }
};

// DELETE /api/performers/:id
export const deletePerformer = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 'Invalid performer ID', 400);
    const performer = await Performer.findById(req.params.id);
    if (!performer) return fail(res, 'Performer not found', 404);
    if (!canModify(req.user, performer)) return fail(res, 'You can only delete performers you created', 403);

    await performer.deleteOne();
    return ok(res, {}, 'Performer deleted');
  } catch (err) { return next(err); }
};

/**
 * PUT /api/performers/:id/availability
 * Body option A (set some days):  { "dates": ["2027-01-10", "2027-01-11"], "status": "blocked" }
 *   status "clear" removes those days.
 * Body option B (replace all):    { "availability": [{ "date": "2027-01-10", "status": "available" }] }
 */
export const setAvailability = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return fail(res, 'Invalid performer ID', 400);
    const performer = await Performer.findById(req.params.id);
    if (!performer) return fail(res, 'Performer not found', 404);
    if (!canModify(req.user, performer)) return fail(res, 'You can only edit performers you created', 403);

    const { dates, status, availability } = req.body || {};

    if (Array.isArray(availability)) {
      performer.availability = availability;
    } else if (Array.isArray(dates) && dates.length > 0) {
      if (status !== 'clear' && !AVAILABILITY_STATUSES.includes(status)) {
        return fail(res, `status must be one of: ${[...AVAILABILITY_STATUSES, 'clear'].join(', ')}`, 400);
      }
      const days = dates.map(toUtcDay);
      if (days.some((d) => !d)) return fail(res, 'Every date must be a valid date', 400);
      const keys = new Set(days.map((d) => d.toISOString().slice(0, 10)));

      const kept = performer.availability.filter(
        (s) => !keys.has(s.date.toISOString().slice(0, 10))
      );
      const added = status === 'clear' ? [] : days.map((date) => ({ date, status }));
      performer.availability = [...kept, ...added].sort((a, b) => new Date(a.date) - new Date(b.date));
    } else {
      return fail(res, 'Send either { dates, status } or { availability }', 400);
    }

    await performer.save();
    return ok(res, performer.availability, 'Availability updated');
  } catch (err) { return validationFail(res, err) || next(err); }
};

/**
 * GET /api/events/:eventId/performer-suggestions?date=&time=&budget=&type=&guests=
 * Query values override the event's own date / category / guest count.
 */
export const getSuggestions = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.eventId);
    if (!event) return fail(res, 'Event not found', 404);
    if (req.user.role !== 'platform_admin' && String(event.organizerId) !== String(req.user._id)) {
      return fail(res, 'You do not have access to this event', 403);
    }

    const { date, time, budget, type, guests } = req.query;
    if (date && !toUtcDay(date)) return fail(res, 'date must be a valid date', 400);

    const criteria = {
      date: date || event.date,
      time: time || event.startTime || '',
      budget: budget !== undefined && budget !== '' ? Number(budget) : null,
      type: type || event.category || '',
      guests: guests ? Number(guests) : event.guestCount
    };

    const performers = await Performer.find({ listingStatus: 'active' });
    const suggestions = rankPerformers(performers, criteria);

    return ok(res, { eventId: event._id, criteria, suggestions }, 'Performer suggestions');
  } catch (err) { return next(err); }
};
