import { Router } from 'express';
import { cueController } from '../controllers/cueController.js';
import { protect, allowRoles } from '../middleware/auth.js';

const router = Router({ mergeParams: true });

router.use(protect, allowRoles('organizer', 'platform_admin'));
router.get('/', cueController.list);
router.get('/logs', cueController.logs);
router.get('/:id', cueController.getOne);
router.post('/', cueController.create);
router.put('/:id', cueController.update);
router.delete('/:id', cueController.remove);
router.post('/:id/status', cueController.setStatus);
router.post('/:id/send-reminder', cueController.sendReminderNow);

export default router;
