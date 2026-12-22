import express from 'express';
import { getHotelDashboard } from '../controllers/hotelController.js';
import { protect, allowRoles } from '../middleware/auth.js';

const router = express.Router();

router.get(
  '/dashboard',
  protect,
  allowRoles('hotel_admin'),
  getHotelDashboard
);

export default router;