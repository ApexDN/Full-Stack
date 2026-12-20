
import mongoose from 'mongoose';
import { Hotel } from '../models/Hotel.js';
import { Menu } from '../models/Menu.js';
import { User } from '../models/User.js';
import { ok, fail } from '../utils/response.js';

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Check hotel ownership or admin access
const isOwnerOrAdmin = (req, hotel) => {
  if (['organizer', 'platform_admin'].includes(req.user.role)) {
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
    if (!['organizer', 'platform_admin'].includes(req.user.role)) {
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
