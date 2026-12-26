import mongoose from 'mongoose';
import { Layout } from '../models/Layout.js';
import { Hotel } from '../models/Hotel.js';
import { eventBus } from '../services/eventBus.js';
import { isValidEventId } from '../services/eventAccess.js';
import { validateCanvasDimension } from '../services/layoutValidation.js';
import { ok, fail } from '../utils/response.js';

const ALLOWED_FIELDS = ['venueId', 'hallId', 'name', 'canvasWidth', 'canvasHeight', 'items'];
const MAX_ITEMS = 500;

function bad(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function validateItem(item, index) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    bad(`items[${index}] must be an object`);
  }
  if (typeof item.id !== 'string' || !item.id.trim()) {
    bad(`items[${index}].id is required`);
  }
  if (typeof item.type !== 'string' || !item.type.trim()) {
    bad(`items[${index}].type is required`);
  }
  for (const field of ['x', 'y', 'w', 'h']) {
    if (typeof item[field] !== 'number' || !Number.isFinite(item[field])) {
      bad(`items[${index}].${field} must be a finite number`);
    }
  }
  if (item.w < 0 || item.h < 0) {
    bad(`items[${index}] width and height must be non-negative`);
  }
  const rotation = item.rotation === undefined ? 0 : item.rotation;
  if (typeof rotation !== 'number' || !Number.isFinite(rotation)) {
    bad(`items[${index}].rotation must be a finite number`);
  }
  for (const field of ['label', 'color']) {
    if (item[field] !== undefined && typeof item[field] !== 'string') {
      bad(`items[${index}].${field} must be a string`);
    }
  }

  return {
    id: item.id.trim(),
    type: item.type.trim(),
    x: item.x,
    y: item.y,
    w: item.w,
    h: item.h,
    rotation,
    label: (item.label || '').trim(),
    color: (item.color || '').trim(),
  };
}

async function layoutChanges(body, event) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    bad('Expected a layout object');
  }

  for (const key of Object.keys(body)) {
    if (!ALLOWED_FIELDS.includes(key)) {
      bad('Field is not editable: ' + key);
    }
  }

  const changes = {};

  if (body.name !== undefined) {
    if (typeof body.name !== 'string') bad('name must be a string');
    changes.name = body.name.trim();
  }

  if (body.canvasWidth !== undefined) {
    changes.canvasWidth = validateCanvasDimension(body.canvasWidth, 'canvasWidth');
  }
  if (body.canvasHeight !== undefined) {
    changes.canvasHeight = validateCanvasDimension(body.canvasHeight, 'canvasHeight');
  }

  if (body.items !== undefined) {
    if (!Array.isArray(body.items)) bad('items must be an array');
    if (body.items.length > MAX_ITEMS) {
      bad(`items must not exceed ${MAX_ITEMS} entries`);
    }
    changes.items = body.items.map(validateItem);
  }

  const eventVenueId = event.venueId ? String(event.venueId) : null;

  if (body.venueId !== undefined) {
    if (body.venueId !== null && !isValidEventId(body.venueId)) {
      bad('venueId must be a valid ObjectId');
    }
    const venueId = body.venueId ? String(body.venueId) : null;
    if (eventVenueId && venueId && venueId !== eventVenueId) {
      bad('Layout venue must match the event venue');
    }
    if (!eventVenueId && venueId && !(await Hotel.exists({ _id: venueId }))) {
      bad('Selected venue does not exist');
    }
    changes.venueId = body.venueId;
  } else if (eventVenueId) {
    changes.venueId = eventVenueId;
  }

  if (body.hallId !== undefined) {
    const hallId = body.hallId;
    if (hallId !== null && !isValidEventId(hallId)) {
      bad('hallId must be a valid ObjectId');
    }
    if (hallId === null) {
      changes.hallId = null;
    } else {
      // Validate that the hall belongs to the event's hotel / layout venue.
      const hotelId = changes.venueId !== undefined
        ? (changes.venueId ? String(changes.venueId) : null)
        : eventVenueId;

      if (!hotelId) {
        bad('A hall can only be selected for a hotel event');
      }
      if (event.hallId && String(event.hallId) !== String(hallId)) {
        bad('Layout hall must match the event hall');
      }
      const hotel = await Hotel.findById(hotelId).select('halls');
      if (!hotel || !hotel.halls.id(String(hallId))) {
        bad('Selected hall does not belong to the event hotel');
      }
      changes.hallId = hallId;
    }
  } else if (event.hallId) {
    changes.hallId = event.hallId;
  }

  return changes;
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

const list = handle(async (req, res) => {
  const layouts = await Layout.find({ eventId: req.params.eventId }).sort({ createdAt: -1 });
  return ok(res, layouts, 'Layouts retrieved');
});

const getOne = handle(async (req, res) => {
  const layout = await Layout.findOne({ _id: req.params.id, eventId: req.params.eventId });
  if (!layout) return fail(res, 'Layout not found', 404);
  return ok(res, layout, 'Layout retrieved');
});

const getCurrent = handle(async (req, res) => {
  const layout = await Layout.findOne({ eventId: req.params.eventId }).sort({ createdAt: -1 });
  return ok(res, layout || null, layout ? 'Event layout retrieved' : 'No event layout saved yet');
});

const create = handle(async (req, res) => {
  const changes = await layoutChanges(req.body, req.event);
  const layout = await Layout.create({
    ...changes,
    eventId: req.params.eventId,
    status: 'draft',
    sentAt: null,
    sentBy: null,
  });
  return ok(res, layout, 'Layout created', 201);
});

const update = handle(async (req, res) => {
  const layout = await Layout.findOne({ _id: req.params.id, eventId: req.params.eventId });
  if (!layout) return fail(res, 'Layout not found', 404);
  if (layout.status === 'sent') {
    return fail(res, 'Sent layouts cannot be edited; create a new layout revision', 409);
  }

  const changes = await layoutChanges(req.body, req.event);
  layout.set(changes);
  await layout.save();
  return ok(res, layout, 'Layout updated');
});

const remove = handle(async (req, res) => {
  const layout = await Layout.findOne({ _id: req.params.id, eventId: req.params.eventId });
  if (!layout) return fail(res, 'Layout not found', 404);
  if (layout.status === 'sent') {
    return fail(res, 'Only draft layouts can be deleted', 409);
  }

  await layout.deleteOne();
  return ok(res, {}, 'Layout deleted');
});

const send = handle(async (req, res) => {
  if (!req.event.venueId) {
    return fail(res, 'Event has no venue to send the layout to', 400);
  }

  const layoutId = req.body?.layoutId;
  if (layoutId !== undefined && !isValidEventId(layoutId)) {
    return fail(res, 'layoutId must be a valid ObjectId', 400);
  }

  const layout = await Layout.findOne({
    eventId: req.params.eventId,
    ...(layoutId ? { _id: layoutId } : {}),
  }).sort({ createdAt: -1 });

  if (!layout) return fail(res, 'Layout not found', 404);
  if (!layout.items || layout.items.length === 0) {
    return fail(res, 'Cannot send an empty layout', 400);
  }

  const venueId = String(req.event.venueId);
  layout.status = 'sent';
  layout.sentAt = new Date();
  layout.sentBy = req.user._id;
  await layout.save();

  eventBus.emit('layout.sent', {
    eventId: req.params.eventId,
    entityId: layout._id.toString(),
    venueId,
    action: 'sent',
    data: {
      _id: layout._id.toString(),
      eventId: req.params.eventId,
      venueId,
      hallId: layout.hallId ? String(layout.hallId) : null,
      name: layout.name,
      canvasWidth: layout.canvasWidth,
      canvasHeight: layout.canvasHeight,
      items: layout.items,
      status: layout.status,
      sentAt: layout.sentAt,
    },
    actor: {
      userId: req.user._id.toString(),
      role: req.user.role,
    },
    timestamp: new Date().toISOString(),
  });

  return ok(res, layout, 'Layout sent to hotel');
});

export const layoutController = { list, getOne, getCurrent, create, update, remove, send };
