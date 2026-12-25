import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { myTickets } from '../controllers/ticketController.js';

const router = Router();

router.get('/', protect, myTickets);

export default router;