import { Router } from 'express';
import mongoose from 'mongoose';
import { protect, allowRoles } from '../middleware/auth.js';
import { Hotel } from '../models/Hotel.js';
import { HallBooking } from '../models/HallBooking.js';
import { Event } from '../models/Event.js';
import { ok, fail } from '../utils/response.js';

const router = Router({ mergeParams: true });

// Contact details are private: this hotel's admin or a platform admin only
router.use(protect, allowRoles('hotel_admin', 'platform_admin'));

const handle = (fn) => async (req, res, next) => {
  try {
    if (req.user.role === 'hotel_admin' && String(req.user.hotelId) !== req.params.hotelId) {
      return fail(res, 'You do not have access to this hotel', 403);
    }
    const hotel = await Hotel.findById(req.params.hotelId);
    if (!hotel) return fail(res, 'Hotel not found', 404);
    return await fn(req, res, hotel);
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
      return fail(res, error.message, 400);
    }
    return next(error);
  }
};

// One active booking per ballroom per date
const clash = (booking) =>
  booking.status !== 'Cancelled' &&
  HallBooking.exists({
    _id: { $ne: booking._id },
    hotelId: booking.hotelId,
    hallId: booking.hallId,
    date: booking.date,
    status: { $ne: 'Cancelled' }
  });

const CLASH = 'This ballroom already has an active booking on that date';

router.get('/', handle(async (req, res, hotel) =>
  ok(res, await HallBooking.find({ hotelId: hotel._id }).sort({ date: 1 }), 'Bookings retrieved')));

router.post('/', handle(async (req, res, hotel) => {
  const { hallId, eventName, date, guestCount, contactPerson, contactNumber } = req.body;
  const hall = hotel.halls.id(hallId);
  if (!hall) return fail(res, 'Select a valid ballroom', 400);
  if (Number(guestCount) > hall.capacity) {
    return fail(res, `Guest count exceeds the capacity of ${hall.name} (${hall.capacity})`, 400);
  }
  const booking = new HallBooking({
    hotelId: hotel._id, hallId, eventName, date, guestCount, contactPerson, contactNumber
  });
  const eventThatDay = await Event.exists({
    venueId: hotel._id,
    hallId,
    date: new Date(`${date}T00:00:00.000Z`),
    status: 'published'
  });
  if (eventThatDay || (await clash(booking))) return fail(res, CLASH, 409);
  await booking.save();
  return ok(res, booking, 'Booking created', 201);
}));

router.patch('/:id', handle(async (req, res, hotel) => {
  const booking = await HallBooking.findOne({ _id: req.params.id, hotelId: hotel._id });
  if (!booking) return fail(res, 'Booking not found', 404);
  booking.status = req.body.status;
  if (await clash(booking)) return fail(res, CLASH, 409);
  await booking.save();
  return ok(res, booking, 'Booking updated');
}));

router.delete('/:id', handle(async (req, res, hotel) => {
  const booking = await HallBooking.findOneAndDelete({ _id: req.params.id, hotelId: hotel._id });
  if (!booking) return fail(res, 'Booking not found', 404);
  return ok(res, null, 'Booking deleted');
}));

export default router;
