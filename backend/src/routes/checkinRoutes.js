import { Router } from 'express';
import { protect, allowRoles } from '../middleware/auth.js';
import { verifyCheckin } from '../controllers/checkinController.js';

const router = Router();

// Only organizers/admins can scan tickets at the gate
router.post('/verify', protect, allowRoles('organizer', 'platform_admin'), verifyCheckin);

export default router;