import { Ticket } from '../models/Ticket.js';
import { buildQrPayload, makeQrImage } from '../services/qrService.js';
import { ok, fail } from '../utils/response.js';

// GET /api/my-tickets — the logged-in user's tickets, each with its QR code
export async function myTickets(req, res) {
  try {
    const tickets = await Ticket.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .populate('tierId', 'name price')
      .populate({
        path: 'eventId',
        select: 'title date startTime endTime venueId',
        populate: { path: 'venueId', select: 'name location' }
      });

    const data = await Promise.all(tickets.map(async (t) => {
      const qrPayload = buildQrPayload({ _id: t._id, eventId: t.eventId?._id || t.eventId });
      return {
        _id: t._id,
        code: t.code,
        holderName: t.holderName,
        checkedInAt: t.checkedInAt,
        event: t.eventId,
        tier: t.tierId,
        qrPayload,
        qrImage: await makeQrImage(qrPayload)
      };
    }));

    return ok(res, data, 'My tickets retrieved');
  } catch (err) { return fail(res, err.message, 500); }
}