import { Router } from 'express';
import { eventScopedCrud } from '../controllers/crudFactory.js';
import { Expense } from '../models/Expense.js';
import { protect, allowRoles } from '../middleware/auth.js';
import { ok, fail } from '../utils/response.js';

const router = Router({ mergeParams: true });
const expenses = eventScopedCrud(Expense);

router.use(protect, allowRoles('organizer', 'platform_admin'));

// View all, or only one category: ?category=Decoration
router.get('/', async (req, res) => {
  try {
    const filter = { eventId: req.params.eventId };
    if (req.query.category) filter.category = String(req.query.category);
    const docs = await Expense.find(filter).sort({ createdAt: -1 });
    return ok(res, docs, 'Records retrieved');
  } catch (err) { return fail(res, err.message, 500); }
});

router.get('/:id', expenses.getOne);
router.post('/', expenses.create);
router.put('/:id', expenses.update);
router.delete('/:id', expenses.remove);

export default router;