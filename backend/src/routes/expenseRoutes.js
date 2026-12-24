import { Router } from 'express';
import { eventScopedCrud } from '../controllers/crudFactory.js';
import { Expense } from '../models/Expense.js';
import { protect, allowRoles } from '../middleware/auth.js';
import { eventBus } from '../services/eventBus.js';
import { ok, fail } from '../utils/response.js';

const router = Router({ mergeParams: true });
const expenses = eventScopedCrud(Expense);

router.use(protect, allowRoles('organizer', 'platform_admin'));

// Send a notification after an expense is added, changed or deleted
router.use((req, res, next) => {
  const action = { POST: 'added', PUT: 'updated', DELETE: 'deleted' }[req.method];
  if (action) res.on('finish', () => {
    if (res.statusCode < 300) eventBus.emit('notification.new', {
      type: 'expense', eventId: req.params.eventId,
      message: `Expense ${action}${req.body?.description ? `: ${req.body.description}` : ''}`
    });
  });
  next();
});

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