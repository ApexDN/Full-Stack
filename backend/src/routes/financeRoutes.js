import { Router } from 'express';
import { Budget } from '../models/Budget.js';
import { Expense } from '../models/Expense.js';
import { protect, allowRoles } from '../middleware/auth.js';
import { ok, fail } from '../utils/response.js';
import { getTicketSummary } from '../services/ticketSummaryService.js';

const router = Router({ mergeParams: true });
const guard = [protect, allowRoles('organizer', 'platform_admin')];

// Set or change the budget
router.put('/budget', guard, async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (req.body.amount === undefined || !(amount >= 0)) return fail(res, 'Amount must be 0 or more');
    const budget = await Budget.findOneAndUpdate(
      { eventId: req.params.eventId }, { amount },
      { new: true, upsert: true }
    );
    return ok(res, budget, 'Budget saved');
  } catch (err) { return fail(res, err.message, 500); }
});

// Budget vs expenses, and profit or loss
router.get('/finance-summary', guard, async (req, res) => {
  try {
    const { eventId } = req.params;
    const budgetDoc = await Budget.findOne({ eventId });
    const expenses = await Expense.find({ eventId });
    const budget = budgetDoc ? budgetDoc.amount : 0;
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const ticketSummary = await getTicketSummary(eventId);
    const revenue = ticketSummary.revenue || 0;
    return ok(res, {
      budget,
      totalExpenses,
      remaining: budget - totalExpenses,
      revenue,
      profit: revenue - totalExpenses
    });
  } catch (err) { return fail(res, err.message, 500); }
});

export default router;