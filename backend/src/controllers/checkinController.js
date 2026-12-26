import { Ticket } from '../models/Ticket.js';
import { verifyQrPayload } from '../services/qrService.js';
import { ok, fail } from '../utils/response.js';
import { eventBus } from '../services/eventBus.js';

// POST /api/checkin/verify  body: { eventId, qr } or { eventId, code }
export async function verifyCheckin(req, res) {
  const { eventId, qr, code } = req.body;
  if (!eventId) return fail(res, 'eventId is required');
  if (!qr && !code) return fail(res, 'Scan a QR code or enter a ticket code');

  try {
    // 1. Find the ticket from the signed QR, or from the typed code
    let ticket;
    if (qr) {
      const parsed = verifyQrPayload(qr);
      if (!parsed) return fail(res, 'Invalid or fake ticket', 400);
      ticket = await Ticket.findById(parsed.ticketId);
    } else {
      ticket = await Ticket.findOne({ code: String(code).trim().toUpperCase() });
    }
    if (!ticket) return fail(res, 'Ticket not found', 404);

    // 2. Ticket must be for THIS event
    if (String(ticket.eventId) !== String(eventId)) {
      return fail(res, 'This ticket is for a different event', 400);
    }

    // 3. Check in ONCE — atomic, so two scans at the same moment can't both pass
    const updated = await Ticket.findOneAndUpdate(
      { _id: ticket._id, checkedInAt: null },
      { checkedInAt: new Date(), checkedInBy: req.user._id },
      { new: true }
    ).populate('tierId', 'name');

    if (!updated) {
      const when = ticket.checkedInAt ? ticket.checkedInAt.toLocaleString() : 'just now';
      return fail(res, `Already checked in at ${when}`, 409);
    }

        // Tell connected dashboards a guest just entered (live update)
    eventBus.emit('ticket.updated', {
      eventId: String(eventId),
      action: 'checked_in',
      code: updated.code
    });

    return ok(res, {
      code: updated.code,
      holderName: updated.holderName,
      tier: updated.tierId?.name,
      checkedInAt: updated.checkedInAt
    }, 'Check-in successful');
  } catch (err) { return fail(res, err.message, 500); }
}