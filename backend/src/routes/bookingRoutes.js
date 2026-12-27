import { Router } from 'express';
import {
  listBookings,
  getBooking,
  createBooking,
  updateBooking,
  confirmBooking,
  cancelBooking,
  deleteBooking
} from '../controllers/bookingController.js';
import { protect, allowRoles } from '../middleware/auth.js';

// Chamika — mounted at /api/events/:eventId/bookings
const router = Router({ mergeParams: true });

router.use(protect, allowRoles('member', 'platform_admin', 'artist'));

router.get('/', listBookings);
router.post('/', createBooking);
router.get('/:id', getBooking);
router.put('/:id', updateBooking);
router.delete('/:id', deleteBooking);
router.patch('/:id/confirm', confirmBooking);
router.patch('/:id/cancel', cancelBooking);

export default router;
