import { Hotel } from '../models/Hotel.js';
import { Layout } from '../models/Layout.js';
import { Booking } from '../models/Booking.js';
import { Expense } from '../models/Expense.js';
import { StageCue } from '../models/StageCue.js';
import { TicketTier } from '../models/TicketTier.js';
import { ok, fail } from '../utils/response.js';

const sum = (list, fn) => list.reduce((total, x) => total + fn(x), 0);

export async function getEventReport(req, res) {
  try {
    const event = req.event;
    const eventId = event._id;
    const [hotel, layout, bookings, expenses, cues, tiers] = await Promise.all([
      event.venueId ? Hotel.findById(event.venueId) : null,
      Layout.findOne({ eventId, status: 'sent' }).sort({ sentAt: -1 }),
      Booking.find({ eventId }),
      Expense.find({ eventId }),
      StageCue.find({ eventId }).sort({ startTime: 1 }),
      TicketTier.find({ eventId }),
    ]);
    const hall = hotel?.halls.id(event.hallId);
    // List price x sold: promo discounts are not recorded on ticket tiers
    const revenue = sum(tiers, (t) => t.sold * t.price);
    const totalExpenses = sum(expenses, (e) => e.amount);

    return ok(res, {
      event: { title: event.title, date: event.date, status: event.status },
      venue: {
        hotel: hotel?.name ?? null,
        location: hotel?.location ?? null,
        hall: hall?.name ?? null,
        guestCount: event.guestCount,
      },
      tickets: {
        sold: sum(tiers, (t) => t.sold),
        capacity: sum(tiers, (t) => t.quantity),
        checkIns: null, // no check-in data on main yet
      },
      performerBookings: {
        total: bookings.length,
        confirmed: bookings.filter((b) => b.status === 'Confirmed').length,
      },
      finance: { revenue, expenses: totalExpenses, profit: revenue - totalExpenses },
      floorPlan: layout && { name: layout.name, sentAt: layout.sentAt, items: layout.items },
      cues: cues.map((c) => ({ title: c.title, startTime: c.startTime, status: c.status })),
    }, 'Report generated');
  } catch (err) {
    return fail(res, err.message, 500);
  }
}
