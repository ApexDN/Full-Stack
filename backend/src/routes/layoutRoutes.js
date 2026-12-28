import { Router } from 'express';
import { layoutController } from '../controllers/layoutController.js';
import { protect, allowRoles } from '../middleware/auth.js';
import { requireEventAccess } from '../middleware/eventScope.js';

const router = Router({ mergeParams: true });

router.use(protect, requireEventAccess);

const read = allowRoles('member', 'platform_admin', 'hotel_admin');
const write = allowRoles('member', 'platform_admin');

router.get('/', read, layoutController.list);
router.get('/current', read, layoutController.getCurrent);
router.get('/:id', read, layoutController.getOne);
router.post('/', write, layoutController.create);
router.post('/send', write, layoutController.send);
router.post('/email', write, layoutController.email);
router.put('/:id', write, layoutController.update);
router.delete('/:id', write, layoutController.remove);

export default router;
