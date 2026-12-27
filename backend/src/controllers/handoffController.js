import { Event } from '../models/Event.js';
import { Hotel } from '../models/Hotel.js';
import { Layout } from '../models/Layout.js';
import { LayoutHandoffRequest } from '../models/LayoutHandoffRequest.js';
import '../models/Menu.js';
import { eventAccessFilter } from '../services/eventAccess.js';
import { ok, fail } from '../utils/response.js';

// The queue has two sources: handoff requests (floor planner) and sent layouts
export async function getHandoffs(req, res) {
  try {
    const hotel = await Hotel.findById(req.user.hotelId);
    if (!hotel) return fail(res, 'No hotel is assigned to this account', 404);

    const [events, requests] = await Promise.all([
      Event.find(eventAccessFilter(req.user)).populate('menuId', 'name'),
      LayoutHandoffRequest.find({ hotelId: hotel._id })
        .sort({ requestedAt: -1 })
        .populate({ path: 'eventId', populate: { path: 'menuId', select: 'name' } })
        .populate('layoutId'),
    ]);
    const byId = new Map(events.map((e) => [String(e._id), e]));
    const layouts = await Layout.find({
      eventId: { $in: [...byId.keys()] },
      venueId: hotel._id,
      status: 'sent',
    }).sort({ sentAt: -1 });

    const row = (e, layout, extra) => ({
      eventName: e.title,
      eventDate: e.date,
      hall: hotel.halls.id(e.hallId)?.name ?? null,
      guestCount: e.guestCount,
      menu: e.menuId?.name ?? null,
      items: layout?.items ?? [],
      ...extra,
    });

    const seen = new Set(); // newest entry per event only
    const first = (id) => !seen.has(String(id)) && seen.add(String(id));

    const fromRequests = requests
      .filter((r) => r.eventId && first(r.eventId._id))
      .map((r) => row(r.eventId, r.layoutId, {
        id: r._id, requestId: r._id, status: r.status, receivedAt: r.requestedAt,
      }));
    const fromLayouts = layouts
      .filter((l) => first(l.eventId))
      .map((l) => row(byId.get(String(l.eventId)), l, {
        id: l._id, status: l.status, receivedAt: l.sentAt,
      }));

    const handoffs = [...fromRequests, ...fromLayouts]
      .sort((a, b) => b.receivedAt - a.receivedAt);
    return ok(res, handoffs, 'Handoffs retrieved');
  } catch (err) {
    return fail(res, err.message, 500);
  }
}
