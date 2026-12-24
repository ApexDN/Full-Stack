import { Event } from '../models/Event.js';
import { Hotel } from '../models/Hotel.js';
import { Layout } from '../models/Layout.js';
import '../models/Menu.js';
import { eventAccessFilter } from '../services/eventAccess.js';
import { ok, fail } from '../utils/response.js';

export async function getHandoffs(req, res) {
  try {
    const hotel = await Hotel.findById(req.user.hotelId);
    if (!hotel) return fail(res, 'No hotel is assigned to this account', 404);

    const events = await Event.find(eventAccessFilter(req.user)).populate('menuId', 'name');
    const byId = new Map(events.map((e) => [String(e._id), e]));
    const layouts = await Layout.find({
      eventId: { $in: [...byId.keys()] },
      venueId: hotel._id,
      status: 'sent',
    }).sort({ sentAt: -1 });

    const seen = new Set(); // newest revision per event only
    const handoffs = layouts
      .filter((l) => !seen.has(String(l.eventId)) && seen.add(String(l.eventId)))
      .map((l) => {
        const e = byId.get(String(l.eventId));
        return {
          id: l._id,
          eventName: e.title,
          eventDate: e.date,
          hall: hotel.halls.id(e.hallId)?.name ?? null,
          guestCount: e.guestCount,
          menu: e.menuId?.name ?? null,
          status: l.status,
          receivedAt: l.sentAt,
          items: l.items,
        };
      });
    return ok(res, handoffs, 'Handoffs retrieved');
  } catch (err) {
    return fail(res, err.message, 500);
  }
}
