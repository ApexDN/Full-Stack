
import mongoose from 'mongoose';
import { Hotel } from '../models/Hotel.js';
import { Menu } from '../models/Menu.js';
import { User } from '../models/User.js';
import { Event } from '../models/Event.js';
import { HallBooking } from '../models/HallBooking.js';
import { ok, fail } from '../utils/response.js';

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Check hotel ownership or admin access
const isOwnerOrAdmin = (req, hotel) => {
  if (['member', 'platform_admin'].includes(req.user.role)) {
    return true;
  }

  return (
    req.user.role === 'hotel_admin' &&
    req.user.hotelId?.toString() === hotel._id.toString()
  );
};

// Create Hotel
export const createHotel = async (req, res, next) => {
  try {
    const hotel = await Hotel.create({
      ...req.body,
      createdBy: req.user._id,
      ownerId: null
    });

    return ok(res, hotel, 'Hotel created successfully', 201);
  } catch (error) {
    next(error);
  }
};

// Get All Hotels
export const getHotels = async (req, res, next) => {
  try {
    const filter = req.user.role === 'hotel_admin'
      ? { _id: req.user.hotelId }
      : {};

    const hotels = await Hotel.find(filter);

    return ok(res, hotels, 'Hotels retrieved successfully');
  } catch (error) {
    next(error);
  }
};

// Get Hotel By ID
export const getHotelById = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return fail(res, 'Invalid hotel ID', 400);
    }

    const hotel = await Hotel.findById(req.params.id);

    if (!hotel) {
      return fail(res, 'Hotel not found', 404);
    }

    if (!isOwnerOrAdmin(req, hotel)) {
      return fail(res, 'You do not have access to this hotel', 403);
    }

    return ok(res, hotel, 'Hotel retrieved successfully');
  } catch (error) {
    next(error);
  }
};

export const getHallAvailability = async (req, res, next) => {
  try {
    const { id: hotelId } = req.params;
    const { eventId } = req.query;
    if (!isValidId(hotelId) || !isValidId(eventId)) {
      return fail(res, 'A valid hotel ID and eventId are required', 400);
    }

    const hotel = await Hotel.findById(hotelId);
    if (!hotel) return fail(res, 'Hotel not found', 404);
    if (!isOwnerOrAdmin(req, hotel)) {
      return fail(res, 'You do not have access to this hotel', 403);
    }

    const event = await Event.findById(eventId);
    if (!event || (req.user.role === 'member' && String(event.organizerId) !== String(req.user._id))) {
      return fail(res, 'Event not found or inaccessible', 404);
    }
    if (String(event.venueId) !== String(hotel._id)) {
      return fail(res, 'Event does not use this hotel', 400);
    }
    if (!event.date) return fail(res, 'Set the event date before selecting a hall', 400);

    const hallIds = hotel.halls.map((hall) => hall._id);
    const eventDate = event.date.toISOString().slice(0, 10);
    const [bookings, events] = await Promise.all([
      HallBooking.find({
        hotelId: hotel._id,
        date: eventDate,
        status: { $ne: 'Cancelled' },
      }).select('hallId').lean(),
      Event.find({
        venueId: hotel._id,
        date: event.date,
        hallId: { $in: hallIds },
        status: 'published',
        _id: { $ne: event._id },
      }).select('hallId').lean(),
    ]);

    const bookedHallIds = new Set([
      ...bookings.map((booking) => String(booking.hallId)),
      ...events.map((bookedEvent) => String(bookedEvent.hallId)),
    ]);
    const guestCount = Number(event.guestCount) || 0;
    const availability = hotel.halls.map((hall) => {
      const reason = hall.status !== 'Available'
        ? hall.status
        : hall.capacity && guestCount > hall.capacity
          ? 'Capacity too small'
          : bookedHallIds.has(String(hall._id))
            ? 'Already booked for this date'
            : null;
      return {
        _id: String(hall._id),
        name: hall.name || '',
        width: hall.width ?? null,
        height: hall.height ?? null,
        capacity: hall.capacity ?? null,
        status: hall.status || 'Available',
        available: !reason,
        reason,
      };
    });

    return ok(res, {
      hotelId: String(hotel._id),
      eventId: String(event._id),
      date: eventDate,
      guestCount,
      halls: availability,
    }, 'Hall availability retrieved');
  } catch (error) {
    next(error);
  }
};

// Update Hotel
export const updateHotel = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return fail(res, 'Invalid hotel ID', 400);
    }

    const hotel = await Hotel.findById(req.params.id);

    if (!hotel) {
      return fail(res, 'Hotel not found', 404);
    }

    if (!isOwnerOrAdmin(req, hotel)) {
      return fail(
        res,
        'You do not have permission to update this hotel',
        403
      );
    }

    const updates = { ...req.body };

    // Prevent ownership fields from being changed
    delete updates.ownerId;
    delete updates.createdBy;
    delete updates.hotelId;
    // Only a platform admin may approve or reject a hotel
    if (req.user.role !== 'platform_admin') delete updates.approvalStatus;

    // Never remove a hall that bookings or events still point to
    if (Array.isArray(updates.halls)) {
      const kept = new Set(updates.halls.map((hall) => String(hall._id)));
      const removed = hotel.halls
        .map((hall) => hall._id)
        .filter((hallId) => !kept.has(String(hallId)));

      if (removed.length) {
        const inUse =
          (await HallBooking.exists({ hotelId: hotel._id, hallId: { $in: removed }, status: { $ne: 'Cancelled' } })) ||
          (await Event.exists({ venueId: hotel._id, hallId: { $in: removed }, status: { $ne: 'cancelled' } }));

        if (inUse) {
          return fail(res, 'This ballroom has active bookings or events', 409);
        }
      }
    }

    const updatedHotel = await Hotel.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    return ok(res, updatedHotel, 'Hotel updated successfully');
  } catch (error) {
    next(error);
  }
};

// Delete Hotel
export const deleteHotel = async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) {
      return fail(res, 'Invalid hotel ID', 400);
    }

    // Only organizers and platform admins can delete hotels
    if (!['member', 'platform_admin'].includes(req.user.role)) {
      return fail(
        res,
        'You do not have permission to delete hotels',
        403
      );
    }

    const hotel = await Hotel.findById(req.params.id);

    if (!hotel) {
      return fail(res, 'Hotel not found', 404);
    }

    // Delete associated menus
    await Menu.deleteMany({ hotelId: hotel._id });
    await HallBooking.deleteMany({ hotelId: hotel._id });

    // Unassign Hotel Admin users
    await User.updateMany(
      { hotelId: hotel._id },
      { $set: { hotelId: null } }
    );

    // Delete hotel
    await hotel.deleteOne();

    return ok(
      res,
      null,
      'Hotel and associated menus deleted successfully'
    );
  } catch (error) {
    next(error);
  }
};

// Assign Hotel Admin

export const assignHotelAdmin = async (req, res, next) => {
  let session;

  try {
    const { id, userId } = req.params;

    if (!isValidId(id) || !isValidId(userId)) {
      return fail(res, 'Invalid hotel or user ID', 400);
    }

    session = await mongoose.startSession();

    let assignedHotel;

    await session.withTransaction(async () => {
      const hotel = await Hotel.findById(id).session(session);

      if (!hotel) {
        const error = new Error('Hotel not found');
        error.status = 404;
        throw error;
      }

      const user = await User.findById(userId).session(session);

      if (!user || user.role !== 'hotel_admin') {
        const error = new Error('Hotel Admin user not found');
        error.status = 404;
        throw error;
      }

      if (
        user.hotelId &&
        user.hotelId.toString() !== hotel._id.toString()
      ) {
        const error = new Error(
          'User is already assigned to another hotel'
        );
        error.status = 409;
        throw error;
      }

      if (
        hotel.ownerId &&
        hotel.ownerId.toString() !== user._id.toString()
      ) {
        const error = new Error(
          'Hotel already has an assigned owner'
        );
        error.status = 409;
        throw error;
      }

      hotel.ownerId = user._id;
      user.hotelId = hotel._id;

      await hotel.save({ session });
      await user.save({ session });

      assignedHotel = hotel;
    });

    return ok(
      res,
      assignedHotel,
      'Hotel Admin assigned successfully'
    );
  } catch (error) {
    if (error.status) {
      return fail(res, error.message, error.status);
    }

    next(error);
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

export const getHotelDashboard = async (req, res, next) => {
  try {
    if (req.user.role !== 'hotel_admin' || !req.user.hotelId) {
      return fail(res, 'No hotel is assigned to this account', 404);
    }

    const hotel = await Hotel.findById(req.user.hotelId);

    if (!hotel) {
      return fail(res, 'Assigned hotel not found', 404);
    }

    const menus = await Menu.find({ hotelId: hotel._id });

    const totalCapacity = hotel.halls.reduce(
      (total, hall) => total + (hall.capacity || 0),
      0
    );

    const averageMenuPrice = menus.length
      ? menus.reduce((total, menu) => total + menu.pricePerPerson, 0) / menus.length
      : 0;

    const menuTypes = [...new Set(menus.map((menu) => menu.type))];

    const dashboard = {
      hotel: {
        id: hotel._id,
        name: hotel.name,
        location: hotel.location,
        approvalStatus: hotel.approvalStatus
      },
      hallSummary: {
        totalHalls: hotel.halls.length,
        totalCapacity
      },
      menuSummary: {
        totalMenus: menus.length,
        menuTypes,
        averagePricePerPerson: Number(averageMenuPrice.toFixed(2))
      }
    };

    return ok(res, dashboard, 'Hotel dashboard retrieved successfully');
  } catch (error) {
    next(error);
  }
};
