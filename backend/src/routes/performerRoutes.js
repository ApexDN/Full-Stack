import { Router } from 'express';
import {
  getPerformers,
  getPerformerById,
  createPerformer,
  updatePerformer,
  deletePerformer,
  setAvailability,
  getMyPerformerProfile,
  upsertMyPerformerProfile
} from '../controllers/performerController.js';
import { protect, allowRoles } from '../middleware/auth.js';

// Chamika — Performer module
const router = Router();

router.use(protect, allowRoles('member', 'platform_admin', 'artist'));

router.get('/me/profile', getMyPerformerProfile);
router.post('/me/profile', upsertMyPerformerProfile);
router.get('/', getPerformers);
router.post('/', createPerformer);
router.get('/:id', getPerformerById);
router.put('/:id', updatePerformer);
router.delete('/:id', deletePerformer);
router.put('/:id/availability', setAvailability);

export default router;
