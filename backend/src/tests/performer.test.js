// Chamika — integration tests for the Performer API (Supertest + in-memory MongoDB)
import { jest } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';
import { User } from '../models/User.js';
import { Performer } from '../models/Performer.js';
import { Event } from '../models/Event.js';
import { signToken } from '../services/tokenService.js';
import { connectTestDB, closeTestDB } from './setup.js';

// Route guards run without a database
describe('Performer routes are protected', () => {
  test('listing performers without a token returns 401', async () => {
    const res = await request(app).get('/api/performers');
    expect(res.status).toBe(401);
  });

  test('suggestions without a token returns 401', async () => {
    const res = await request(app).get('/api/events/0123456789abcdef01234567/performer-suggestions');
    expect(res.status).toBe(401);
  });
});

const describeDb = process.env.RUN_DB_TESTS === '1' ? describe : describe.skip;

describeDb('Performer CRUD API', () => {
  jest.setTimeout(120000);

  let organizer;
  let otherOrganizer;
  let admin;
  let attendee;

  const auth = (method, path, user) =>
    request(app)[method](path).set('Authorization', `Bearer ${signToken(user)}`);

  const validPerformer = {
    name: 'The Colombo Jazz Trio',
    category: 'band',
    genre: 'jazz',
    feeMin: 50000,
    feeMax: 80000,
    rating: 4.5,
    maxAudience: 300,
    contactEmail: 'trio@example.test'
  };

  beforeAll(async () => { await connectTestDB(); });
  afterAll(async () => { await closeTestDB(); });

  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), Performer.deleteMany({}), Event.deleteMany({})]);
    [organizer, otherOrganizer, admin, attendee] = await User.create([
      { name: 'Org One', email: 'org1@example.test', password: 'testpass123', role: 'organizer' },
      { name: 'Org Two', email: 'org2@example.test', password: 'testpass123', role: 'organizer' },
      { name: 'Admin', email: 'admin@example.test', password: 'testpass123', role: 'platform_admin' },
      { name: 'Attendee', email: 'att@example.test', password: 'testpass123', role: 'attendee' }
    ]);
  });

  test('organizer can create a performer', async () => {
    const res = await auth('post', '/api/performers', organizer).send(validPerformer);
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe(validPerformer.name);
    expect(res.body.data.createdBy).toBe(String(organizer._id));
  });

  test('attendee cannot create a performer (403)', async () => {
    const res = await auth('post', '/api/performers', attendee).send(validPerformer);
    expect(res.status).toBe(403);
  });

  test('missing required fields return 400 with messages', async () => {
    const res = await auth('post', '/api/performers', organizer).send({ genre: 'jazz' });
    expect(res.status).toBe(400);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  test('feeMax lower than feeMin is rejected', async () => {
    const res = await auth('post', '/api/performers', organizer)
      .send({ ...validPerformer, feeMin: 90000, feeMax: 10000 });
    expect(res.status).toBe(400);
  });

  test('list supports category filter and name search', async () => {
    await auth('post', '/api/performers', organizer).send(validPerformer);
    await auth('post', '/api/performers', organizer).send({ name: 'DJ Nova', category: 'dj' });

    const byCategory = await auth('get', '/api/performers?category=dj', organizer);
    expect(byCategory.body.data.map((p) => p.name)).toEqual(['DJ Nova']);

    const bySearch = await auth('get', '/api/performers?search=jazz', organizer);
    expect(bySearch.body.data).toHaveLength(1);
  });

  test('creator can update; another organizer cannot (403)', async () => {
    const created = await auth('post', '/api/performers', organizer).send(validPerformer);
    const id = created.body.data._id;

    const ok = await auth('put', `/api/performers/${id}`, organizer).send({ rating: 5 });
    expect(ok.status).toBe(200);
    expect(ok.body.data.rating).toBe(5);

    const denied = await auth('put', `/api/performers/${id}`, otherOrganizer).send({ rating: 1 });
    expect(denied.status).toBe(403);
  });

  test('platform admin can delete any performer', async () => {
    const created = await auth('post', '/api/performers', organizer).send(validPerformer);
    const id = created.body.data._id;

    const res = await auth('delete', `/api/performers/${id}`, admin);
    expect(res.status).toBe(200);
    expect(await Performer.findById(id)).toBeNull();
  });

  test('invalid and unknown IDs return 400 and 404', async () => {
    expect((await auth('get', '/api/performers/not-an-id', organizer)).status).toBe(400);
    expect((await auth('get', '/api/performers/0123456789abcdef01234567', organizer)).status).toBe(404);
  });

  test('availability: set, overwrite and clear days', async () => {
    const created = await auth('post', '/api/performers', organizer).send(validPerformer);
    const id = created.body.data._id;

    let res = await auth('put', `/api/performers/${id}/availability`, organizer)
      .send({ dates: ['2027-01-10', '2027-01-11'], status: 'available' });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);

    res = await auth('put', `/api/performers/${id}/availability`, organizer)
      .send({ dates: ['2027-01-11'], status: 'blocked' });
    expect(res.body.data.find((s) => s.date.startsWith('2027-01-11')).status).toBe('blocked');

    res = await auth('put', `/api/performers/${id}/availability`, organizer)
      .send({ dates: ['2027-01-10'], status: 'clear' });
    expect(res.body.data).toHaveLength(1);
  });

  test('availability rejects an unknown status', async () => {
    const created = await auth('post', '/api/performers', organizer).send(validPerformer);
    const res = await auth('put', `/api/performers/${created.body.data._id}/availability`, organizer)
      .send({ dates: ['2027-01-10'], status: 'maybe' });
    expect(res.status).toBe(400);
  });

  describe('suggestions', () => {
    let event;

    beforeEach(async () => {
      event = await Event.create({
        title: 'Wedding Reception',
        category: 'band',
        date: new Date('2027-01-10T00:00:00.000Z'),
        guestCount: 200,
        organizerId: organizer._id
      });
    });

    test('booked performers are left out and results are sorted by score', async () => {
      await Performer.create([
        { ...validPerformer, name: 'Free Band', createdBy: organizer._id,
          availability: [{ date: '2027-01-10', status: 'available' }] },
        { ...validPerformer, name: 'Busy Band', createdBy: organizer._id,
          availability: [{ date: '2027-01-10', status: 'booked' }] },
        { name: 'Pricey DJ', category: 'dj', feeMin: 900000, feeMax: 950000, createdBy: organizer._id }
      ]);

      const res = await auth('get', `/api/events/${event._id}/performer-suggestions?budget=100000`, organizer);
      expect(res.status).toBe(200);

      const names = res.body.data.suggestions.map((s) => s.performer.name);
      expect(names).toEqual(['Free Band', 'Pricey DJ']);
      expect(res.body.data.suggestions[0].reasons).toHaveLength(5);
      expect(res.body.data.criteria.type).toBe('band'); // taken from event.category
    });

    test('another organizer cannot get suggestions for this event (403)', async () => {
      const res = await auth('get', `/api/events/${event._id}/performer-suggestions`, otherOrganizer);
      expect(res.status).toBe(403);
    });

    test('unknown event returns 404', async () => {
      const res = await auth('get', '/api/events/0123456789abcdef01234567/performer-suggestions', organizer);
      expect(res.status).toBe(404);
    });
  });
});
