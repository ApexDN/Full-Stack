// Chamika — integration tests for the booking workflow (Supertest + in-memory MongoDB)
import { jest } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';
import { User } from '../models/User.js';
import { Performer } from '../models/Performer.js';
import { Event } from '../models/Event.js';
import { Booking } from '../models/Booking.js';
import { StageCue } from '../models/StageCue.js';
import { eventBus } from '../services/eventBus.js';
import { signToken } from '../services/tokenService.js';
import { connectTestDB, closeTestDB } from './setup.js';

describe('Booking routes are protected', () => {
  test('listing bookings without a token returns 401', async () => {
    const res = await request(app).get('/api/events/0123456789abcdef01234567/bookings');
    expect(res.status).toBe(401);
  });
});

const describeDb = process.env.RUN_DB_TESTS === '1' ? describe : describe.skip;

describeDb('Booking workflow API', () => {
  jest.setTimeout(120000);

  let organizer;
  let otherOrganizer;
  let event;
  let performer;

  const auth = (method, path, user = organizer) =>
    request(app)[method](path).set('Authorization', `Bearer ${signToken(user)}`);
  const base = () => `/api/events/${event._id}/bookings`;
  const book = (body = {}) => auth('post', base()).send({ performerId: performer._id, ...body });
  const dayStatus = async () => {
    const p = await Performer.findById(performer._id);
    return p.availability.find((s) => s.date.toISOString().startsWith('2027-01-10'))?.status || null;
  };

  beforeAll(async () => { await connectTestDB(); });
  afterAll(async () => { await closeTestDB(); });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}), Performer.deleteMany({}), Event.deleteMany({}),
      Booking.deleteMany({}), StageCue.deleteMany({})
    ]);
    [organizer, otherOrganizer] = await User.create([
      { name: 'Org One', email: 'org1@example.test', password: 'testpass123', role: 'organizer' },
      { name: 'Org Two', email: 'org2@example.test', password: 'testpass123', role: 'organizer' }
    ]);
    event = await Event.create({
      title: 'Wedding Reception',
      category: 'band',
      date: new Date('2027-01-10T00:00:00.000Z'),
      startTime: '18:00',
      endTime: '23:00',
      guestCount: 200,
      organizerId: organizer._id
    });
    performer = await Performer.create({
      name: 'The Colombo Jazz Trio',
      category: 'band',
      feeMin: 50000,
      feeMax: 80000,
      contactEmail: 'trio@example.test',
      createdBy: organizer._id
    });
  });

  test('creates a Pending booking using the event date/time and the performer\'s min fee', async () => {
    const res = await book({ startTime: '19:30', durationMin: 45 });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      status: 'Pending',
      performerName: 'The Colombo Jazz Trio',
      performerEmail: 'trio@example.test',
      startTime: '19:30',
      durationMin: 45,
      fee: 50000
    });
    expect(res.body.data.date).toMatch(/^2027-01-10/);
  });

  test('cannot book a performer who is blocked that day (409)', async () => {
    await Performer.updateOne(
      { _id: performer._id },
      { availability: [{ date: new Date('2027-01-10T00:00:00.000Z'), status: 'blocked' }] }
    );
    const res = await book({ startTime: '19:30' });
    expect(res.status).toBe(409);
  });

  test('confirm marks the day booked, creates a linked stage cue and emits events', async () => {
    const emitted = [];
    const listener = (p) => emitted.push(p);
    eventBus.on('booking.updated', listener);

    const created = await book({ startTime: '19:30', durationMin: 45 });
    const res = await auth('patch', `${base()}/${created.body.data._id}/confirm`);
    eventBus.off('booking.updated', listener);

    expect(res.status).toBe(200);
    expect(res.body.data.booking.status).toBe('Confirmed');
    expect(await dayStatus()).toBe('booked');

    const cue = await StageCue.findById(res.body.data.booking.cueId);
    expect(cue).not.toBeNull();
    expect(cue).toMatchObject({
      performerName: 'The Colombo Jazz Trio',
      performerEmail: 'trio@example.test',
      durationMin: 45,
      status: 'Scheduled'
    });
    expect(String(cue.eventId)).toBe(String(event._id));
    expect(emitted.map((p) => p.action)).toEqual(['created', 'confirmed']);
  });

  test('a second booking for the same performer and day cannot be confirmed (409)', async () => {
    const otherEvent = await Event.create({
      title: 'Second party', date: new Date('2027-01-10T00:00:00.000Z'), organizerId: organizer._id
    });
    const first = await book({ startTime: '19:30' });
    const second = await auth('post', `/api/events/${otherEvent._id}/bookings`)
      .send({ performerId: performer._id, startTime: '21:00' });
    expect(second.status).toBe(201); // still Pending, so allowed

    await auth('patch', `${base()}/${first.body.data._id}/confirm`);
    const res = await auth('patch', `/api/events/${otherEvent._id}/bookings/${second.body.data._id}/confirm`);
    expect(res.status).toBe(409);
  });

  test('cancelling a confirmed booking frees the day and cancels the cue', async () => {
    const created = await book({ startTime: '19:30' });
    const confirmed = await auth('patch', `${base()}/${created.body.data._id}/confirm`);
    const cueId = confirmed.body.data.booking.cueId;

    const res = await auth('patch', `${base()}/${created.body.data._id}/cancel`).send({ reason: 'Client changed plans' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'Cancelled', cancelReason: 'Client changed plans' });
    expect(await dayStatus()).toBe('available');
    expect((await StageCue.findById(cueId)).status).toBe('Cancelled');
  });

  test('status rules: cancelled cannot be confirmed, confirmed cannot be edited or deleted', async () => {
    const a = await book({ startTime: '19:30' });
    await auth('patch', `${base()}/${a.body.data._id}/cancel`);
    expect((await auth('patch', `${base()}/${a.body.data._id}/confirm`)).status).toBe(400);

    const b = await book({ startTime: '20:30' });
    await auth('patch', `${base()}/${b.body.data._id}/confirm`);
    expect((await auth('put', `${base()}/${b.body.data._id}`).send({ fee: 1 })).status).toBe(400);
    expect((await auth('delete', `${base()}/${b.body.data._id}`)).status).toBe(400);
  });

  test('a Pending booking can be edited and deleted', async () => {
    const created = await book({ startTime: '19:30' });
    const id = created.body.data._id;

    const edited = await auth('put', `${base()}/${id}`).send({ startTime: '20:00', fee: 60000 });
    expect(edited.status).toBe(200);
    expect(edited.body.data).toMatchObject({ startTime: '20:00', fee: 60000 });

    expect((await auth('put', `${base()}/${id}`).send({ startTime: '25:99' })).status).toBe(400);
    expect((await auth('delete', `${base()}/${id}`)).status).toBe(200);
    expect(await Booking.findById(id)).toBeNull();
  });

  test('list supports a status filter', async () => {
    const a = await book({ startTime: '19:30' });
    await book({ startTime: '21:00' });
    await auth('patch', `${base()}/${a.body.data._id}/confirm`);

    const res = await auth('get', `${base()}?status=Confirmed`);
    expect(res.body.data).toHaveLength(1);
  });

  test('another organizer cannot see or book on this event (403)', async () => {
    expect((await auth('get', base(), otherOrganizer)).status).toBe(403);
    const res = await auth('post', base(), otherOrganizer).send({ performerId: performer._id, startTime: '19:30' });
    expect(res.status).toBe(403);
  });

  test('bad performer IDs return 400 and 404', async () => {
    expect((await auth('post', base()).send({ performerId: 'nope', startTime: '19:30' })).status).toBe(400);
    expect((await auth('post', base()).send({ performerId: '0123456789abcdef01234567', startTime: '19:30' })).status).toBe(404);
  });
});
