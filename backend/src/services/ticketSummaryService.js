import { TicketTier } from '../models/TicketTier.js';

// Shared by the ticket-summary route and Amasha's finance summary
export async function getTicketSummary(eventId) {
  const tiers = await TicketTier.find({ eventId });

  let sold = 0;
  let capacity = 0;
  let revenue = 0;

  const byTier = tiers.map((t) => {
    const tierRevenue = t.sold * t.price;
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

  return {
    sold,
    remaining: capacity - sold,
    revenue,
    checkIns: 0,
    byTier
  };
}