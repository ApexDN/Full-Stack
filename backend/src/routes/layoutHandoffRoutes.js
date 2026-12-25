import { Router } from 'express';
import { layoutHandoffController } from '../controllers/layoutHandoffController.js';
import { protect, allowRoles } from '../middleware/auth.js';
import { requireEventAccess } from '../middleware/eventScope.js';

const router = Router({ mergeParams: true });

router.use(protect, requireEventAccess);

router.get('/', allowRoles('organizer', 'platform_admin', 'hotel_admin'), layoutHandoffController.listForEvent);
router.post('/', allowRoles('organizer'), layoutHandoffController.createRequest);

export default router;
