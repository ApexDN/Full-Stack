import { Router } from 'express';

import {
  calendarEvents
} from '../controllers/eventController.js';

import {
  protect,
  allowRoles
} from '../middleware/auth.js';

const router = Router();

// Retrieve events for the calendar
router.get(
  '/',
  protect,
  allowRoles(
    'organizer',
    'platform_admin',
    'hotel_admin'
  ),
  calendarEvents
);

export default router;