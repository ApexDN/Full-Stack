
import mongoose from 'mongoose';
import { Menu } from '../models/Menu.js';
import { Hotel } from '../models/Hotel.js';
import { ok, fail } from '../utils/response.js';

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Check hotel access
const checkHotelAccess = async (req, res) => {
  const { hotelId } = req.params;

  if (!isValidId(hotelId)) {
    fail(res, 'Invalid hotel ID', 400);
    return null;
  }

  const hotel = await Hotel.findById(hotelId);

  if (!hotel) {
    fail(res, 'Hotel not found', 404);
    return null;
  }

  // Hotel Admin can access only their assigned hotel
  if (
    req.user.role === 'hotel_admin' &&
    req.user.hotelId?.toString() !== hotel._id.toString()
  ) {
    fail(res, 'You do not have access to this hotel', 403);
    return null;
  }

  return hotel;
};

// Create Menu
export const createMenu = async (req, res, next) => {
  try {
    const hotel = await checkHotelAccess(req, res);
    if (!hotel) return;

    const menu = await Menu.create({
      name: req.body.name,
      description: req.body.description,
      options: req.body.options,
      pricePerPerson: req.body.pricePerPerson,
      type: req.body.type,
      hotelId: hotel._id
    });

    return ok(res, menu, 'Menu created successfully', 201);
  } catch (error) {
    next(error);
  }
};

// Get Menus
export const getMenus = async (req, res, next) => {
  try {
    const hotel = await checkHotelAccess(req, res);
    if (!hotel) return;

    const menus = await Menu.find({
      hotelId: hotel._id
    });

    return ok(res, menus, 'Menus retrieved successfully');
  } catch (error) {
    next(error);
  }
};

// Get Menu By ID
export const getMenuById = async (req, res, next) => {
  try {
    const hotel = await checkHotelAccess(req, res);
    if (!hotel) return;

    if (!isValidId(req.params.menuId)) {
      return fail(res, 'Invalid menu ID', 400);
    }

    const menu = await Menu.findOne({
      _id: req.params.menuId,
      hotelId: hotel._id
    });

    if (!menu) {
      return fail(res, 'Menu not found', 404);
    }

    return ok(res, menu, 'Menu retrieved successfully');
  } catch (error) {
    next(error);
  }
};

// Update Menu
export const updateMenu = async (req, res, next) => {
  try {
    const hotel = await checkHotelAccess(req, res);
    if (!hotel) return;

    if (!isValidId(req.params.menuId)) {
      return fail(res, 'Invalid menu ID', 400);
    }

    const updates = {
      name: req.body.name,
      description: req.body.description,
      options: req.body.options,
      pricePerPerson: req.body.pricePerPerson,
      type: req.body.type
    };

    Object.keys(updates).forEach((key) => {
      if (updates[key] === undefined) {
        delete updates[key];
      }
    });

    const menu = await Menu.findOneAndUpdate(
      {
        _id: req.params.menuId,
        hotelId: hotel._id
      },
      updates,
      { new: true, runValidators: true }
    );

    if (!menu) {
      return fail(res, 'Menu not found', 404);
    }

    return ok(res, menu, 'Menu updated successfully');
  } catch (error) {
    next(error);
  }
};

// Delete Menu
export const deleteMenu = async (req, res, next) => {
  try {
    const hotel = await checkHotelAccess(req, res);
    if (!hotel) return;

    if (!isValidId(req.params.menuId)) {
      return fail(res, 'Invalid menu ID', 400);
    }

    const menu = await Menu.findOneAndDelete({
      _id: req.params.menuId,
      hotelId: hotel._id
    });

    if (!menu) {
      return fail(res, 'Menu not found', 404);
    }

    return ok(res, null, 'Menu deleted successfully');
  } catch (error) {
    next(error);
  }
};
