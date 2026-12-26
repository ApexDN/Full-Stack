import { Router } from 'express';
import { layoutHandoffController } from '../controllers/layoutHandoffController.js';
import { protect, allowRoles } from '../middleware/auth.js';

const router = Router();

router.use(protect, allowRoles('hotel_admin'));

router.get('/handoff-requests', layoutHandoffController.listForHotel);
router.patch('/handoff-requests/:id/accept', layoutHandoffController.acceptRequest);
router.patch('/handoff-requests/:id/reject', layoutHandoffController.rejectRequest);

export default router;
