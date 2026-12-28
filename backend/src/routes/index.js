import { Router } from 'express';
import authRoutes from './authRoutes.js';
import cueRoutes from './cueRoutes.js';
import eventExtrasRoutes from './eventExtrasRoutes.js';
import hotelRoutes from './hotelRoutes.js';
import hallBookingRoutes from './hallBookingRoutes.js';
import menuRoutes from './menuRoutes.js';
import hallLayoutRoutes from './hallLayoutRoutes.js';
import hotelDashboardRoutes from './hotelDashboardRoutes.js';
import hotelHandoffRoutes from './hotelHandoffRoutes.js';
import layoutHandoffRoutes from './layoutHandoffRoutes.js';
import eventRoutes from './eventRoutes.js';
import calendarRoutes from './calendarRoutes.js';
import performerRoutes from './performerRoutes.js';
import suggestionRoutes from './suggestionRoutes.js';
import bookingRoutes from './bookingRoutes.js';
import { protect, allowRoles } from '../middleware/auth.js';
import { listMyBookings, confirmMyBooking, cancelMyBooking } from '../controllers/bookingController.js';
import expenseRoutes from './expenseRoutes.js';
import supplierRoutes from './supplierRoutes.js';
import financeRoutes from './financeRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import layoutRoutes from './layoutRoutes.js';
import ticketTierRoutes from './ticketTierRoutes.js';
import ticketSummaryRoutes from './ticketSummaryRoutes.js';
import orderRoutes from './orderRoutes.js';
import myTicketRoutes from './myTicketRoutes.js';
import checkinRoutes from './checkinRoutes.js';

// ObjectId constraint prevents static routes like /events/calendar or
// /events/:id/publish (Yenara) from being swallowed by the generic mounts below.
import reportRoutes from './reportRoutes.js';

const ID = ':eventId([0-9a-fA-F]{24})';

const router = Router();
router.use('/hotels/:hotelId([0-9a-fA-F]{24})/hall-bookings', hallBookingRoutes); // Sandeka
router.use('/auth', authRoutes);
router.use('/notifications', notificationRoutes); // Amasha
router.use('/hotels', hotelRoutes);
router.use('/hotel', hotelDashboardRoutes);
router.use('/hotel', hotelHandoffRoutes);
router.use('/hotels/:hotelId/menus', menuRoutes);
router.use('/hotels/:hotelId([0-9a-fA-F]{24})/halls/:hallId([0-9a-fA-F]{24})/layout', hallLayoutRoutes);
// Static module routes must be registered before generic /events/:id mounts.
router.use('/events', eventRoutes);
router.use('/events/calendar', calendarRoutes);
router.use('/performers', performerRoutes);                              // Chamika
router.use('/orders', orderRoutes);                                      // Udara
router.use('/my-tickets', myTicketRoutes);                               // Udara
router.use('/checkin', checkinRoutes);                                   // Udara

// Specific sub-resources must be mounted before generic /events/:eventId routers.
router.use(`/events/${ID}/performer-suggestions`, suggestionRoutes);  // Chamika
const myBookingsRouter = Router();
myBookingsRouter.use(protect, allowRoles('artist', 'platform_admin'));
myBookingsRouter.get('/mine', listMyBookings);
myBookingsRouter.patch('/mine/:id/confirm', confirmMyBooking);
myBookingsRouter.patch('/mine/:id/cancel', cancelMyBooking);
router.use('/bookings', myBookingsRouter);                             // Chamika (artist view)
router.use(`/events/${ID}/bookings`, bookingRoutes);                  // Chamika
router.use(`/events/${ID}/layout`, layoutRoutes);   // Dewmith
router.use(`/events/${ID}/handoff-requests`, layoutHandoffRoutes); // Dewmith
router.use(`/events/${ID}/cues`, cueRoutes);        // Dulan
router.use(`/events/${ID}/expenses`, expenseRoutes); // Amasha
router.use(`/events/${ID}/suppliers`, supplierRoutes); // Amasha
router.use(`/events/${ID}/ticket-tiers`, ticketTierRoutes); // Udara
router.use(`/events/${ID}/report`, reportRoutes); // Sandeka
router.use(`/events/${ID}/ticket-summary`, ticketSummaryRoutes); // Udara
router.use(`/events/${ID}`, financeRoutes); // Amasha
router.use(`/events/${ID}`, eventExtrasRoutes);     // Dulan (requirements/tasks/templates/notepad)

// Other modules mount here as they are built (all use the same ID constraint):
// router.use('/events', eventRoutes);                  // Yenara
// router.use('/hotels', hotelRoutes);                  // Sandeka
// router.use('/orders', orderRoutes);                  // Udara

export default router;
