import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { checkout } from '../controllers/orderController.js';

const router = Router();

// Any logged-in user can buy tickets
router.post('/checkout', protect, checkout);

export default router;