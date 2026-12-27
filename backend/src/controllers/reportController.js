
import { Hotel } from '../models/Hotel.js';
import { Layout } from '../models/Layout.js';
import { Expense } from '../models/Expense.js';
import { Booking } from '../models/Booking.js';
import { LayoutHandoffRequest } from '../models/LayoutHandoffRequest.js';
import { getTicketSummary } from '../services/ticketSummaryService.js';
import { StageCue } from '../models/StageCue.js';
import { ok, fail } from '../utils/response.js';

const sum = (items, getValue) =>
  items.reduce((total, item) => total + getValue(item), 0);

export async function getEventReport(req, res) {
  try {
    const event = req.event;

    if (!event) {
      return fail(res, 'Event not found', 404);
    }

    const eventId = event._id;

    const [hotel, sentLayout, handoff, expenses, sales, bookings, cues] =
      await Promise.all([
        event.venueId
          ? Hotel.findById(event.venueId)
          : Promise.resolve(null),

        Layout.findOne({ eventId, status: 'sent' }).sort({ sentAt: -1 }),

        LayoutHandoffRequest.findOne({ eventId, status: { $ne: 'rejected' } })
          .sort({ requestedAt: -1 })
          .populate('layoutId'),

        Expense.find({ eventId }),

        // Same source as the finance screen: amounts actually paid and real check-ins
        getTicketSummary(eventId),

        Booking.find({ eventId }),

        StageCue.find({ eventId }).sort({ startTime: 1 }),
      ]);

    const hall = hotel?.halls?.id(event.hallId);

    // A floor plan can reach the hotel as a sent layout or as a handoff request
    const layout = sentLayout ?? handoff?.layoutId ?? null;
    const floorPlanDate = sentLayout?.sentAt ?? handoff?.requestedAt;

    const totalExpenses = sum(
      expenses,
      (expense) => expense.amount || 0
    );

    // Cue summary
    const cueSummary = {
      total: cues.length,
      scheduled: cues.filter((cue) => cue.status === 'Scheduled').length,
      ready: cues.filter((cue) => cue.status === 'Ready').length,
      inProgress: cues.filter((cue) => cue.status === 'In Progress').length,
      completed: cues.filter((cue) => cue.status === 'Completed').length,
      cancelled: cues.filter((cue) => cue.status === 'Cancelled').length,
    };

    const report = {
      event: {
        id: event._id,
        title: event.title,
        date: event.date,
        status: event.status,
      },

      venue: {
        hotel: hotel?.name ?? null,
        location: hotel?.location ?? null,
        hall: hall?.name ?? null,
        guestCount: event.guestCount ?? 0,
      },

      tickets: {
        sold: sales.sold,
        capacity: sales.sold + sales.remaining,
        remaining: sales.remaining,
        checkIns: sales.checkIns,
        byTier: sales.byTier,
      },

      performerBookings: {
        total: bookings.length,
        confirmed: bookings.filter((b) => b.status === 'Confirmed').length,
      },

      finance: {
        revenue: sales.revenue,
        expenses: totalExpenses,
        profit: sales.revenue - totalExpenses,
      },

      floorPlan: layout
        ? {
            name: layout.name,
            sentAt: floorPlanDate,
            items: layout.items,
          }
        : null,

      cueSummary,

      cues: cues.map((cue) => ({
        title: cue.title,
        performerName: cue.performerName,
        startTime: cue.startTime,
        durationMin: cue.durationMin,
        responsible: cue.responsible,
        status: cue.status,
        dispatchLog: cue.dispatchLog,
      })),
    };

    return ok(
      res,
      report,
      'Event report generated successfully'
    );
  } catch (error) {
    console.error('Event report error:', error);

    return fail(res, 'Failed to generate event report', 500);
  }
}
