import { Router } from 'express';
import { eventScopedCrud } from '../controllers/crudFactory.js';
import { Requirement } from '../models/Requirement.js';
import { Task } from '../models/Task.js';
import { listTemplates, createTemplate, applyTemplate, getNotepad, saveNotepad } from '../controllers/eventExtrasController.js';
import { protect, allowRoles } from '../middleware/auth.js';

const router = Router({ mergeParams: true });
router.use(protect, allowRoles('organizer', 'platform_admin'));

const reqCrud = eventScopedCrud(Requirement);
router.get('/requirements', reqCrud.list);
router.get('/requirements/:id', reqCrud.getOne);
router.post('/requirements', reqCrud.create);
router.put('/requirements/:id', reqCrud.update);
router.delete('/requirements/:id', reqCrud.remove);

const taskCrud = eventScopedCrud(Task);
router.get('/tasks', taskCrud.list);
router.get('/tasks/:id', taskCrud.getOne);
router.post('/tasks', taskCrud.create);
router.put('/tasks/:id', taskCrud.update);
router.delete('/tasks/:id', taskCrud.remove);

router.get('/templates', listTemplates);
router.post('/templates', createTemplate);
router.post('/templates/:id/apply', applyTemplate);

router.get('/notepad', getNotepad);
router.put('/notepad', saveNotepad);

export default router;
