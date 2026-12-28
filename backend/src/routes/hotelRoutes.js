
import express from 'express';
import {
  createHotel,
  getHotels,
  getHotelById,
  getHallAvailability,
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
  allowRoles('member', 'platform_admin'),
  createHotel
);

// Get All Hotels
router.get(
  '/',
  allowRoles('member', 'platform_admin', 'hotel_admin'),
  getHotels
);

// Assign Hotel Admin
router.patch(
  '/:id/assign-admin/:userId',
  allowRoles('platform_admin'),
  assignHotelAdmin
);

router.get(
  '/:id/hall-availability',
  allowRoles('member', 'platform_admin'),
  getHallAvailability
);

// Get Hotel By ID
router.get(
  '/:id',
  allowRoles('member', 'platform_admin', 'hotel_admin'),
  getHotelById
);

// Update Hotel
router.put(
  '/:id',
  allowRoles('member', 'platform_admin', 'hotel_admin'),
  updateHotel
);

// Delete Hotel
router.delete(
  '/:id',
  allowRoles('member', 'platform_admin'),
  deleteHotel
);

export default router;
