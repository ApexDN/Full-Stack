import express from 'express';
import { getHotelDashboard } from '../controllers/hotelController.js';
import { getHandoffs } from '../controllers/handoffController.js';
import { protect, allowRoles } from '../middleware/auth.js';

const router = express.Router();

router.get(
  '/dashboard',
  protect,
  allowRoles('hotel_admin'),
  getHotelDashboard
);

router.get('/handoffs', protect, allowRoles('hotel_admin'), getHandoffs);

export default router;