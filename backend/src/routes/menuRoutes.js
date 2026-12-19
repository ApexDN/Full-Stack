import express from 'express';

import {
  createMenu,
  getMenus,
  getMenuById,
  updateMenu,
  deleteMenu
} from '../controllers/menuController.js';

import { protect, allowRoles } from '../middleware/auth.js';

const router = express.Router({ mergeParams: true });

router.use(protect, allowRoles('organizer', 'platform_admin'));

router.post('/', createMenu);
router.get('/', getMenus);
router.get('/:menuId', getMenuById);
router.put('/:menuId', updateMenu);
router.delete('/:menuId', deleteMenu);

export default router;