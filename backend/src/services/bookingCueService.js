/**
 * Links Chamika's bookings to Dulan's stage cues.
 * A confirmed booking becomes a cue on the run sheet; a cancelled booking
 * cancels its cue. Every change is announced with `cue.updated` so the
 * Live Stage Console refreshes on its own.
 */
import { StageCue } from '../models/StageCue.js';
import { emitDomain } from './eventBus.js';

/**
 * Turn a booking's day + "HH:mm" into a real Date for the cue.
 * The time is read as local time on the server (Sri Lanka time when run on a
 * team laptop), because event times are entered as local clock times.
 */
export function cueStartFromBooking(date, startTime) {
  const day = new Date(date).toISOString().slice(0, 10);
  return new Date(`${day}T${startTime}:00`);
}

export function cueFieldsFromBooking(booking) {
  return {
    eventId: booking.eventId,
    title: `${booking.performerName} performance`,
    performerName: booking.performerName,
    performerEmail: booking.performerEmail || '',
    startTime: cueStartFromBooking(booking.date, booking.startTime),
    durationMin: booking.durationMin,
    responsible: 'Stage manager',
    status: 'Scheduled'
  };
}

export async function createCueForBooking(booking) {
  const cue = await StageCue.create(cueFieldsFromBooking(booking));
  emitDomain('cue.updated', { eventId: String(booking.eventId), cue, action: 'created' });
  return cue;
}

export async function cancelCueForBooking(booking) {
  if (!booking.cueId) return null;
  const cue = await StageCue.findOneAndUpdate(
    { _id: booking.cueId, eventId: booking.eventId },
    { status: 'Cancelled' },
    { new: true }
  );
  if (cue) emitDomain('cue.updated', { eventId: String(booking.eventId), cue, action: 'status' });
  return cue;
}

export async function removeCue(cueId) {
  if (cueId) await StageCue.findByIdAndDelete(cueId);
}
