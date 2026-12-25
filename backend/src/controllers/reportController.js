
import { Hotel } from '../models/Hotel.js';
import { Layout } from '../models/Layout.js';
import { Expense } from '../models/Expense.js';
import { TicketTier } from '../models/TicketTier.js';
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

    const [hotel, layout, expenses, ticketTiers, cues] =
      await Promise.all([
        event.venueId
          ? Hotel.findById(event.venueId)
          : Promise.resolve(null),

        Layout.findOne({
          eventId,
          status: 'sent',
        }).sort({ sentAt: -1 }),

        Expense.find({ eventId }),

        TicketTier.find({ eventId }),

        StageCue.find({ eventId }).sort({ startTime: 1 }),
      ]);

    const hall = hotel?.halls?.id(event.hallId);

    // Ticket summary
    const ticketsSold = sum(
      ticketTiers,
      (tier) => tier.sold || 0
    );

    const ticketCapacity = sum(
      ticketTiers,
      (tier) => tier.quantity || 0
    );

    // Financial summary
    const revenue = sum(
      ticketTiers,
      (tier) => (tier.sold || 0) * (tier.price || 0)
    );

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
        sold: ticketsSold,
        capacity: ticketCapacity,
        remaining: Math.max(ticketCapacity - ticketsSold, 0),
        checkIns: null,
      },

      finance: {
        revenue,
        expenses: totalExpenses,
        profit: revenue - totalExpenses,
      },

      floorPlan: layout
        ? {
            name: layout.name,
            sentAt: layout.sentAt,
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
