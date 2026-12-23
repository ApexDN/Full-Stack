import { Router } from 'express';

import {
  createEvent,
  listEvents,
  getEvent,
  updateEvent,
  deleteEvent,
  publishEvent,
  listPublicEvents,
  getPublicEvent,
  changeStatus,
  moderateEvent
} from '../controllers/eventController.js';

import {
  protect,
  allowRoles
} from '../middleware/auth.js';

const router = Router();

const id = '/:id([0-9a-fA-F]{24})';

// Read permissions
const read = allowRoles(
  'organizer',
  'platform_admin',
  'hotel_admin'
);

// Write permissions
const write = allowRoles(
  'organizer',
  'platform_admin'
);

// Public event listing
router.get('/public', listPublicEvents);

// Public event details
router.get('/public' + id, getPublicEvent);

// Create event
router.post('/', protect, write, createEvent);
router.get('/', protect, read, listEvents);

// Publish event
router.patch(
  id + '/publish',
  protect,
  write,
  publishEvent
);

// Complete or cancel an event
router.patch(
  id + '/status',
  protect,
  write,
  changeStatus
);

// Platform admin event moderation
router.patch(
  id + '/moderation',
  protect,
  allowRoles('platform_admin'),
  moderateEvent
);

// Get individual event
router.get(id, protect, read, getEvent);

// Update event
router.put(id, protect, write, updateEvent);

// Delete draft event
router.delete(id, protect, write, deleteEvent);

export default router;