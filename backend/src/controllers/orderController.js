import crypto from 'node:crypto';
import { Event } from '../models/Event.js';
import { TicketTier } from '../models/TicketTier.js';
import { Order } from '../models/Order.js';
import { Ticket } from '../models/Ticket.js';
import { ok, fail } from '../utils/response.js';
import { eventBus } from '../services/eventBus.js';

// Short readable ticket code, e.g. "3F9A1-C07BE"
const makeCode = () => {
  const hex = crypto.randomBytes(5).toString('hex').toUpperCase();
  return `${hex.slice(0, 5)}-${hex.slice(5)}`;
};

export async function checkout(req, res) {
  const { eventId, tierId, promoCode, mealPreference } = req.body;
  const quantity = Number(req.body.quantity);
  const attendee = req.body.attendee || {};

  // 1. Basic input checks
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    return fail(res, 'Quantity must be a whole number from 1 to 10');
  }
  if (!attendee.name || !attendee.email) {
    return fail(res, 'Attendee name and email are required');
  }

  let reserved = false;
  try {
    // 2. Event must exist and be published
    const event = await Event.findById(eventId);
    if (!event || event.status !== 'published') {
      return fail(res, 'Event is not open for ticket sales', 404);
    }

    // 3. Tier must belong to this event and be on sale now
    const tier = await TicketTier.findOne({ _id: tierId, eventId });
    if (!tier) return fail(res, 'Ticket tier not found', 404);
    const now = new Date();
    if (tier.saleStart && now < tier.saleStart) return fail(res, 'Sales have not started yet');
    if (tier.saleEnd && now > tier.saleEnd) return fail(res, 'Sales have ended');

    // 4. Optional promo code
    let discountPercent = 0;
    if (promoCode) {
      const promo = tier.promoCodes.find((p) => p.code === String(promoCode).toUpperCase());
      if (!promo) return fail(res, 'Invalid promo code');
      discountPercent = promo.discountPercent;
    }

    // 5. Reserve seats in ONE atomic step — prevents overselling
    const updated = await TicketTier.findOneAndUpdate(
      { _id: tier._id, $expr: { $lte: [{ $add: ['$sold', quantity] }, '$quantity'] } },
      { $inc: { sold: quantity } },
      { new: true }
    );
    if (!updated) return fail(res, 'Not enough tickets left', 409);
    reserved = true;

    // 6. Work out the price and create the order (mock payment)
    const unitPrice = tier.isFree ? 0 : tier.price;
    const total = Math.round(unitPrice * quantity * (100 - discountPercent) / 100);
    const order = await Order.create({
      eventId, tierId: tier._id, userId: req.user._id,
      quantity, unitPrice, promoCode: promoCode ? String(promoCode).toUpperCase() : null,
      discountPercent, total, attendee, mealPreference,
      payment: { method: 'mock', reference: `MOCK-${makeCode()}` }
    });

    // 7. One ticket per seat
    const tickets = await Ticket.insertMany(
      Array.from({ length: quantity }, () => ({
        orderId: order._id, eventId, tierId: tier._id, userId: req.user._id,
        code: makeCode(), holderName: attendee.name
      }))
    );

        // Tell connected dashboards that sales changed (live update)
    eventBus.emit('ticket.updated', {
      eventId: String(eventId),
      tierId: String(tier._id),
      action: 'sold',
      quantity,
      sold: updated.sold
    });

    return ok(res, { order, tickets }, 'Checkout complete', 201);
  } catch (err) {
    // Give the seats back if anything failed after reserving
    if (reserved) await TicketTier.updateOne({ _id: tierId }, { $inc: { sold: -quantity } });
    return fail(res, err.message, 400);
  }
}