import mongoose from 'mongoose';
import { Hotel } from '../models/Hotel.js';
import { HallLayout } from '../models/HallLayout.js';
import { Event } from '../models/Event.js';
import { isValidEventId } from '../services/eventAccess.js';
import { validateCanvasDimension, validateLayoutItems } from '../services/layoutValidation.js';
import { ok, fail } from '../utils/response.js';

const EDITABLE_FIELDS = ['canvasWidth', 'canvasHeight', 'items'];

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
    if (err?.code === 11000) {
      return fail(res, 'Hall layout already exists for this hall', 409);
    }
    if (
      err instanceof mongoose.Error.ValidationError ||
      err instanceof mongoose.Error.CastError
    ) {
      return fail(res, err.message, 400);
    }
    return fail(res, err.message, 500);
  }
};

async function resolveHotelHall(req, action = 'read') {
  const { hotelId, hallId } = req.params;
  if (!isValidEventId(hotelId) || !isValidEventId(hallId)) {
    bad('Invalid hotel or hall ID', 400);
  }

  const role = req.user.role;
  if (action === 'write' && role !== 'hotel_admin') {
    bad('You do not have permission to perform this action', 403);
  }
  if (role === 'hotel_admin') {
    if (!req.user.hotelId || String(req.user.hotelId) !== hotelId) {
      bad('You do not have access to this hotel', 403);
    }
  } else if (action === 'read' && role !== 'organizer' && role !== 'platform_admin') {
    bad('You do not have permission to perform this action', 403);
  }

  const hotel = await Hotel.findById(hotelId);
  if (!hotel) bad('Hotel not found', 404);

  const hall = hotel.halls.id(hallId);
  if (!hall) bad('Hall not found', 404);

  if (action === 'read' && role === 'organizer') {
    // Organizers may only read the base map for a hall used by one of their events.
    const hasEvent = await Event.exists({
      organizerId: req.user._id,
      venueId: hotel._id,
      $or: [{ hallId: hall._id }, { hallId: null }, { hallId: { $exists: false } }],
    });
    if (!hasEvent) bad('You do not have access to this hotel hall layout', 403);
  }

  return { hotel, hall };
}

function parseChanges(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    bad('Expected a hall layout object');
  }
  for (const key of Object.keys(body)) {
    if (!EDITABLE_FIELDS.includes(key)) bad('Field is not editable: ' + key);
  }

  const changes = {};
  if (body.canvasWidth !== undefined) {
    changes.canvasWidth = validateCanvasDimension(body.canvasWidth, 'canvasWidth');
  }
  if (body.canvasHeight !== undefined) {
    changes.canvasHeight = validateCanvasDimension(body.canvasHeight, 'canvasHeight');
  }
  if (body.items !== undefined) {
    changes.items = validateLayoutItems(body.items);
  }
  if (Object.keys(changes).length === 0) {
    bad('Provide at least one of: canvasWidth, canvasHeight, items');
  }
  return changes;
}

function toResponse(hotel, hall, layout) {
  return {
    _id: layout?._id?.toString() || null,
    hotelId: hotel._id.toString(),
    hallId: hall._id.toString(),
    hall: {
      _id: hall._id.toString(),
      name: hall.name || '',
      width: hall.width ?? null,
      height: hall.height ?? null,
      capacity: hall.capacity ?? null,
    },
    canvasWidth: layout?.canvasWidth ?? 1200,
    canvasHeight: layout?.canvasHeight ?? 800,
    items: layout?.items ?? [],
    updatedBy: layout?.updatedBy ? String(layout.updatedBy) : null,
    createdAt: layout?.createdAt || null,
    updatedAt: layout?.updatedAt || null,
    exists: Boolean(layout),
  };
}

const getHallLayout = handle(async (req, res) => {
  const { hotel, hall } = await resolveHotelHall(req, 'read');
  const layout = await HallLayout.findOne({ hotelId: hotel._id, hallId: hall._id });
  return ok(res, toResponse(hotel, hall, layout), layout ? 'Hall layout retrieved' : 'No hall layout saved yet');
});

const upsertHallLayout = handle(async (req, res) => {
  const { hotel, hall } = await resolveHotelHall(req, 'write');
  const changes = parseChanges(req.body);

  const layout = await HallLayout.findOneAndUpdate(
    { hotelId: hotel._id, hallId: hall._id },
    {
      $set: { ...changes, updatedBy: req.user._id },
      $setOnInsert: {
        hotelId: hotel._id,
        hallId: hall._id,
        canvasWidth: changes.canvasWidth ?? 1200,
        canvasHeight: changes.canvasHeight ?? 800,
        items: changes.items ?? [],
      },
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );

  return ok(res, toResponse(hotel, hall, layout), 'Hall layout saved');
});

export const hallLayoutController = { getHallLayout, upsertHallLayout };
