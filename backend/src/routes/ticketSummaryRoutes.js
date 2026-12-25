import { Router } from 'express';
import { protect, allowRoles } from '../middleware/auth.js';
import { getTicketSummary } from '../services/ticketSummaryService.js';
import { ok, fail } from '../utils/response.js';

const router = Router({ mergeParams: true });

// Sales figures are private: organizer and admin only
router.get('/', protect, allowRoles('organizer', 'platform_admin'), async (req, res) => {
  try {
    const summary = await getTicketSummary(req.params.eventId);
    return ok(res, summary, 'Ticket summary retrieved');
  } catch (err) { return fail(res, err.message, 500); }
});

export default router;