import { TicketTier } from '../models/TicketTier.js';
import { Event } from '../models/Event.js';
import { ok, fail } from '../utils/response.js';

// Only these fields can be set by the client — "sold" is protected
const EDITABLE = ['name', 'description', 'price', 'quantity', 'saleStart', 'saleEnd', 'promoCodes', 'isFree'];

const pick = (body) => Object.fromEntries(
  Object.entries(body).filter(([key]) => EDITABLE.includes(key))
);

// All tiers together must not exceed the event's guest count
async function checkCapacity(eventId, newQuantity, excludeId = null) {
  const event = await Event.findById(eventId);
  if (!event) return 'Event not found';
  if (!event.guestCount) return null;
  const others = await TicketTier.find({ eventId, _id: { $ne: excludeId } });
  const total = others.reduce((sum, t) => sum + t.quantity, 0) + newQuantity;
  if (total > event.guestCount) {
    return `Total tickets (${total}) would exceed event capacity (${event.guestCount})`;
  }
  return null;
}

export async function listTiers(req, res) {
  try {
    const tiers = await TicketTier.find({ eventId: req.params.eventId }).sort({ price: 1 });
    return ok(res, tiers, 'Ticket tiers retrieved');
  } catch (err) { return fail(res, err.message, 500); }
}

export async function getTier(req, res) {
  try {
    const tier = await TicketTier.findOne({ _id: req.params.id, eventId: req.params.eventId });
    if (!tier) return fail(res, 'Ticket tier not found', 404);
    return ok(res, tier, 'Ticket tier retrieved');
  } catch (err) { return fail(res, err.message, 500); }
}

export async function createTier(req, res) {
  try {
    const data = pick(req.body);
    const capacityError = await checkCapacity(req.params.eventId, Number(data.quantity) || 0);
    if (capacityError) return fail(res, capacityError, 400);
    const tier = await TicketTier.create({ ...data, eventId: req.params.eventId });
    return ok(res, tier, 'Ticket tier created', 201);
  } catch (err) { return fail(res, err.message, 400); }
}

export async function updateTier(req, res) {
  try {
    const tier = await TicketTier.findOne({ _id: req.params.id, eventId: req.params.eventId });
    if (!tier) return fail(res, 'Ticket tier not found', 404);
    const data = pick(req.body);
    if (data.quantity !== undefined) {
      const capacityError = await checkCapacity(req.params.eventId, Number(data.quantity), tier._id);
      if (capacityError) return fail(res, capacityError, 400);
    }
    tier.set(data);
    await tier.save();
    return ok(res, tier, 'Ticket tier updated');
  } catch (err) { return fail(res, err.message, 400); }
}

export async function deleteTier(req, res) {
  try {
    const tier = await TicketTier.findOne({ _id: req.params.id, eventId: req.params.eventId });
    if (!tier) return fail(res, 'Ticket tier not found', 404);
    if (tier.sold > 0) return fail(res, 'Cannot delete a tier that already has sales', 409);
    await tier.deleteOne();
    return ok(res, {}, 'Ticket tier deleted');
  } catch (err) { return fail(res, err.message, 500); }
}