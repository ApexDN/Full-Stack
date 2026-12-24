// Chamika — unit tests for booking rules and the booking → stage cue mapping (no database)
import { canTransition, BOOKING_TRANSITIONS } from '../models/Booking.js';
import { cueStartFromBooking, cueFieldsFromBooking } from '../services/bookingCueService.js';

describe('Booking status rules', () => {
  test('Pending can be confirmed or cancelled', () => {
    expect(canTransition('Pending', 'Confirmed')).toBe(true);
    expect(canTransition('Pending', 'Cancelled')).toBe(true);
  });

  test('Confirmed can only be cancelled', () => {
    expect(canTransition('Confirmed', 'Cancelled')).toBe(true);
    expect(canTransition('Confirmed', 'Pending')).toBe(false);
    expect(canTransition('Confirmed', 'Confirmed')).toBe(false);
  });

  test('Cancelled is final', () => {
    expect(BOOKING_TRANSITIONS.Cancelled).toEqual([]);
    expect(canTransition('Cancelled', 'Confirmed')).toBe(false);
  });

  test('unknown statuses are rejected', () => {
    expect(canTransition('Maybe', 'Confirmed')).toBe(false);
  });
});

describe('Booking → stage cue mapping', () => {
  const booking = {
    eventId: '665a1f2b8c9d4e0012345678',
    performerName: 'The Colombo Jazz Trio',
    performerEmail: 'trio@example.test',
    date: new Date('2027-01-10T00:00:00.000Z'),
    startTime: '19:30',
    durationMin: 45
  };

  test('combines the booking day and HH:mm into one start time (server local time)', () => {
    const start = cueStartFromBooking(booking.date, booking.startTime);
    expect(start.getFullYear()).toBe(2027);
    expect(start.getMonth()).toBe(0);
    expect(start.getDate()).toBe(10);
    expect(start.getHours()).toBe(19);
    expect(start.getMinutes()).toBe(30);
  });

  test('copies the fields Dulan\'s StageCue needs', () => {
    const cue = cueFieldsFromBooking(booking);
    expect(cue).toMatchObject({
      eventId: booking.eventId,
      title: 'The Colombo Jazz Trio performance',
      performerName: 'The Colombo Jazz Trio',
      performerEmail: 'trio@example.test',
      durationMin: 45,
      status: 'Scheduled'
    });
    expect(cue.startTime).toBeInstanceOf(Date);
  });
});
