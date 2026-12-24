import { Router } from 'express';
import { getEventReport } from '../controllers/reportController.js';
import { protect, allowRoles } from '../middleware/auth.js';
import { requireEventAccess } from '../middleware/eventScope.js';

const router = Router({ mergeParams: true });
// Financial data: hotel admins and attendees are excluded
router.get('/', protect, allowRoles('organizer', 'platform_admin'), requireEventAccess, getEventReport);
export default router;
