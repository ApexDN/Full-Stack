import { TicketTier } from '../models/TicketTier.js';
import { Order } from '../models/Order.js';
import { Ticket } from '../models/Ticket.js';

// Shared by the ticket-summary route and Amasha's finance summary
export async function getTicketSummary(eventId) {
  const tiers = await TicketTier.find({ eventId });
  const orders = await Order.find({ eventId, status: 'confirmed' });
  const checkIns = await Ticket.countDocuments({ eventId, checkedInAt: { $ne: null } });

  // Real money paid per tier (after promo discounts)
  const paidByTier = {};
  for (const o of orders) {
    const key = String(o.tierId);
    paidByTier[key] = (paidByTier[key] || 0) + o.total;
  }

  let sold = 0;
  let capacity = 0;
  let revenue = 0;

  const byTier = tiers.map((t) => {
    const tierRevenue = paidByTier[String(t._id)] || 0;
    sold += t.sold;
    capacity += t.quantity;
    revenue += tierRevenue;
    return {
      tierId: t._id,
      name: t.name,
      price: t.price,
      quantity: t.quantity,
      sold: t.sold,
      remaining: t.quantity - t.sold,
      revenue: tierRevenue
    };
  });

  return { sold, remaining: capacity - sold, revenue, checkIns, byTier };
}