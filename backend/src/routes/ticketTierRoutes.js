import { Router } from 'express';
import { protect, allowRoles } from '../middleware/auth.js';
import { listTiers, getTier, createTier, updateTier, deleteTier } from '../controllers/ticketTierController.js';

const router = Router({ mergeParams: true });
const manage = [protect, allowRoles('organizer', 'platform_admin')];

router.get('/', listTiers);          // public: attendees need to see prices
router.get('/:id', getTier);
router.post('/', manage, createTier);
router.put('/:id', manage, updateTier);
router.delete('/:id', manage, deleteTier);

export default router;