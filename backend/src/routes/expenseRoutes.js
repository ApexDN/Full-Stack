import { Router } from 'express';
import { eventScopedCrud } from '../controllers/crudFactory.js';
import { Expense } from '../models/Expense.js';
import { protect, allowRoles } from '../middleware/auth.js';

const router = Router({ mergeParams: true });
const expenses = eventScopedCrud(Expense);

router.use(protect, allowRoles('organizer', 'platform_admin'));
router.get('/', expenses.list);
router.get('/:id', expenses.getOne);
router.post('/', expenses.create);
router.put('/:id', expenses.update);
router.delete('/:id', expenses.remove);

export default router;