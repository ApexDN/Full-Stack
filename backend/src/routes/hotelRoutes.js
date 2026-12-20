
import express from 'express';
import {
  createHotel,
  getHotels,
  getHotelById,
  updateHotel,
  deleteHotel,
  assignHotelAdmin
} from '../controllers/hotelController.js';

import { protect, allowRoles } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);

// Create Hotel
router.post(
  '/',
  allowRoles('organizer', 'platform_admin'),
  createHotel
);

// Get All Hotels
router.get(
  '/',
  allowRoles('organizer', 'platform_admin', 'hotel_admin'),
  getHotels
);

// Assign Hotel Admin
router.patch(
  '/:id/assign-admin/:userId',
  allowRoles('platform_admin'),
  assignHotelAdmin
);

// Get Hotel By ID
router.get(
  '/:id',
  allowRoles('organizer', 'platform_admin', 'hotel_admin'),
  getHotelById
);

// Update Hotel
router.put(
  '/:id',
  allowRoles('organizer', 'platform_admin', 'hotel_admin'),
  updateHotel
);

// Delete Hotel
router.delete(
  '/:id',
  allowRoles('organizer', 'platform_admin'),
  deleteHotel
);

export default router;
