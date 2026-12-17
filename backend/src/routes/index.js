import { Router } from 'express';
import authRoutes from './authRoutes.js';

const router = Router();
router.use('/auth', authRoutes);

// Other modules will mount here:
// router.use('/events', eventRoutes);      // Yenara
// router.use('/hotels', hotelRoutes);      // Sandeka
// router.use('/events/:id/layout', layoutRoutes); // Dewmith
// router.use('/performers', performerRoutes);     // Chamika
// router.use('/orders', orderRoutes);             // Udara
// router.use('/events/:id/bookings', bookingRoutes); // Amasha
// router.use('/events/:id/cues', cueRoutes);      // Dulan

export default router;
