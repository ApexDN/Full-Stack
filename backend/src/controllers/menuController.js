import { Menu } from '../models/Menu.js';

export const createMenu = async (req, res, next) => {
  try {
    const menu = await Menu.create({
      ...req.body,
      hotelId: req.params.hotelId
    });

    res.status(201).json({
      success: true,
      message: 'Menu created successfully',
      data: menu
    });
  } catch (error) {
    next(error);
  }
};

export const getMenus = async (req, res, next) => {
  try {
    const menus = await Menu.find({
      hotelId: req.params.hotelId
    });

    res.status(200).json({
      success: true,
      data: menus
    });
  } catch (error) {
    next(error);
  }
};

export const getMenuById = async (req, res, next) => {
  try {
    const menu = await Menu.findOne({
      _id: req.params.menuId,
      hotelId: req.params.hotelId
    });

    if (!menu) {
      return res.status(404).json({
        success: false,
        message: 'Menu not found'
      });
    }

    res.status(200).json({
      success: true,
      data: menu
    });
  } catch (error) {
    next(error);
  }
};

export const updateMenu = async (req, res, next) => {
  try {
    const menu = await Menu.findOneAndUpdate(
      {
        _id: req.params.menuId,
        hotelId: req.params.hotelId
      },
      req.body,
      { new: true, runValidators: true }
    );

    if (!menu) {
      return res.status(404).json({
        success: false,
        message: 'Menu not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Menu updated successfully',
      data: menu
    });
  } catch (error) {
    next(error);
  }
};

export const deleteMenu = async (req, res, next) => {
  try {
    const menu = await Menu.findOneAndDelete({
      _id: req.params.menuId,
      hotelId: req.params.hotelId
    });

    if (!menu) {
      return res.status(404).json({
        success: false,
        message: 'Menu not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Menu deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};