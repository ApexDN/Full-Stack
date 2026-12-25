import { Router } from 'express';
import { hallLayoutController } from '../controllers/hallLayoutController.js';
import { protect, allowRoles } from '../middleware/auth.js';

const router = Router({ mergeParams: true });

router.use(protect);

// Read: hotel admin of that hotel, organizer (to load base for event), or platform admin.
// Write is enforced in the controller (hotel_admin of this hotel or platform_admin) so we can
// give a precise 403 and also allow organizers to read without opening writes.
router.get('/', allowRoles('organizer', 'hotel_admin', 'platform_admin'), hallLayoutController.getHallLayout);
router.put('/', allowRoles('hotel_admin'), hallLayoutController.upsertHallLayout);

export default router;
