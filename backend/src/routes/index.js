import { Router } from 'express';
import authRoutes from './authRoutes.js';
import cueRoutes from './cueRoutes.js';
import eventExtrasRoutes from './eventExtrasRoutes.js';

const router = Router();
router.use('/auth', authRoutes);
router.use('/events/:eventId/cues', cueRoutes);          // Dulan
router.use('/events/:eventId', eventExtrasRoutes);      // Dulan (requirements/tasks/templates/notepad)

// Other modules mount here as they are built:
// router.use('/events', eventRoutes);            // Yenara
// router.use('/hotels', hotelRoutes);            // Sandeka
// router.use('/events/:eventId/layout', layoutRoutes); // Dewmith
// router.use('/performers', performerRoutes);    // Chamika
// router.use('/orders', orderRoutes);            // Udara
// router.use('/events/:eventId/bookings', bookingRoutes); // Amasha

export default router;
