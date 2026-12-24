import { Router } from 'express';
import { eventScopedCrud } from '../controllers/crudFactory.js';
import { Supplier } from '../models/Supplier.js';
import { protect, allowRoles } from '../middleware/auth.js';

const router = Router({ mergeParams: true });
const suppliers = eventScopedCrud(Supplier);

router.use(protect, allowRoles('organizer', 'platform_admin'));
router.get('/', suppliers.list);
router.get('/:id', suppliers.getOne);
router.post('/', suppliers.create);
router.put('/:id', suppliers.update);
router.delete('/:id', suppliers.remove);

export default router;