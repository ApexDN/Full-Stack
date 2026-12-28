import mongoose from 'mongoose';
import { Layout } from '../models/Layout.js';
import { Hotel } from '../models/Hotel.js';
import { HallLayout } from '../models/HallLayout.js';
import { eventBus } from '../services/eventBus.js';
import { isValidEventId } from '../services/eventAccess.js';
import { validateCanvasDimension, validateLayoutItems } from '../services/layoutValidation.js';
import { validateWallSegments } from '../services/wallLayoutValidation.js';
import { buildBrandedEmail, sendMail } from '../services/mailService.js';
import { ok, fail } from '../utils/response.js';

const ALLOWED_FIELDS = [
  'venueId',
  'hallId',
  'name',
  'canvasWidth',
  'canvasHeight',
  'widthMeters',
  'heightMeters',
  'walls',
  'items',
];

function bad(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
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

  if (body.widthMeters !== undefined || body.heightMeters !== undefined) {
    for (const field of ['widthMeters', 'heightMeters']) {
      const value = body[field];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 1 || value > 500) {
        bad(`${field} must be between 1 and 500 metres`);
      }
      changes[field] = value;
    }
  }

  if (body.walls !== undefined) {
    if (event.venueId) {
      bad('Hotel hall walls are managed by the hotel administrator');
    }
    if (!changes.widthMeters || !changes.heightMeters) {
      bad('Provide widthMeters and heightMeters when saving walls');
    }
    changes.walls = validateWallSegments(
      body.walls,
      changes.widthMeters,
      changes.heightMeters,
    );
  }

  if (body.items !== undefined) {
    changes.items = validateLayoutItems(body.items);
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
  if (!layout.hallId) return fail(res, 'Select an available hall before sending the layout', 400);
  const hallLayout = await HallLayout.findOne({
    hotelId: req.event.venueId,
    hallId: layout.hallId,
  }).select('walls');
  if (!hallLayout || hallLayout.walls.length < 3) {
    return fail(res, 'The selected hall does not have a saved wall plan', 409);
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

const email = handle(async (req, res) => {
  if (req.event.venueId) {
    return fail(res, 'Use Send to Hotel for hotel events', 400);
  }
  const recipient = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return fail(res, 'Enter a valid recipient email address', 400);
  }

  const layoutId = req.body?.layoutId;
  if (!isValidEventId(layoutId)) return fail(res, 'layoutId must be a valid ObjectId', 400);
  const layout = await Layout.findOne({ _id: layoutId, eventId: req.params.eventId });
  if (!layout) return fail(res, 'Layout not found', 404);
  if (layout.walls.length < 3) {
    return fail(res, 'Save a complete hall outline before emailing the floor plan', 400);
  }

  const title = req.event.title || 'Event';
  const attachment = {
    event: {
      id: String(req.event._id),
      title,
      date: req.event.date,
      guestCount: req.event.guestCount,
    },
    layout: layout.toObject(),
  };
  await sendMail({
    to: recipient,
    subject: `Floor plan for ${title}`,
    text: `The floor plan for "${title}" is attached as a JSON file.`,
    html: buildBrandedEmail({
      title: 'Event floor plan',
      intro: `The floor plan for "${title}" is attached.`,
      details: [
        { label: 'Event', value: title },
        { label: 'Recipient', value: recipient },
      ],
    }),
    attachments: [{
      filename: 'event-floor-plan.json',
      content: Buffer.from(JSON.stringify(attachment, null, 2)),
      contentType: 'application/json',
    }],
  });
  return ok(res, { recipient, layoutId: String(layout._id) }, 'Floor plan emailed');
});

export const layoutController = { list, getOne, getCurrent, create, update, remove, send, email };
