import { Router } from 'express';
import { getSuggestions } from '../controllers/performerController.js';
import { protect, allowRoles } from '../middleware/auth.js';

// Chamika — mounted at /api/events/:eventId/performer-suggestions
const router = Router({ mergeParams: true });

router.get('/', protect, allowRoles('organizer', 'platform_admin'), getSuggestions);

export default router;
