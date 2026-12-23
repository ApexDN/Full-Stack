import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';

import {
  Event,
  isDateOnly,
  publishErrors
} from '../models/Event.js';

import {
  markCalendarConflicts
} from '../controllers/eventController.js';

import { User } from '../models/User.js';
import { Hotel } from '../models/Hotel.js';
import { Menu } from '../models/Menu.js';
import { signToken } from '../services/tokenService.js';

import {
  connectTestDB,
  closeTestDB
} from './setup.js';

// Unit tests — No database required
describe('Event model and permissions', () => {

  test('Accepts incomplete draft events', async () => {

    const event = new Event({
      organizerId: new mongoose.Types.ObjectId()
    });

    await expect(
      event.validate()
    ).resolves.toBeUndefined();

    expect(event.status).toBe('draft');

    expect(
      publishErrors(event)
    ).toContain('title is required');
  });

  test('Rejects incomplete published events', async () => {

    const event = new Event({
      organizerId: new mongoose.Types.ObjectId(),
      status: 'published'
    });

    await expect(event.validate()).rejects.toThrow();
  });

  test('Rejects invalid calendar dates', () => {

    expect(isDateOnly('2027-02-30')).toBe(false);
    expect(isDateOnly('2027-02-28')).toBe(true);
  });

  test('Detects overlapping events', () => {

    const base = {
      organizerId: 'owner',
      date: new Date('2027-03-01'),
      status: 'published'
    };

    const events = markCalendarConflicts([

      {
        ...base,
        _id: 'a',
        startTime: '10:00',
        endTime: '12:00'
      },

      {
        ...base,
        _id: 'b',
        startTime: '11:00',
        endTime: '12:30'
      },

      {
        ...base,
        _id: 'c',
        startTime: '12:30',
        endTime: '13:30'
      }

    ]);

    expect(events[0].conflictIds).toEqual(['b']);
    expect(events[2].hasConflict).toBe(false);
  });

  test('Protects event endpoints', async () => {

    const response = await request(app)
      .post('/api/events')
      .send({});

    expect(response.status).toBe(401);
  });

  test('Protects calendar endpoints', async () => {

    const response = await request(app)
      .get('/api/events/calendar');

    expect(response.status).toBe(401);
  });
});

// Integration tests — Isolated test database
const describeDb =
  process.env.RUN_DB_TESTS === '1'
    ? describe
    : describe.skip;

describeDb('Event CRUD API', () => {

  jest.setTimeout(120000);

  let owner;
  let other;
  let admin;
  let attendee;
  let hotel;
  let menu;

  function auth(method, path, user) {

    return request(app)[method](path)
      .set(
        'Authorization',
        'Bearer ' + signToken(user)
      );
  }

  const createDraft = (body = {}) =>
    auth('post', '/api/events', owner).send(body);

  beforeAll(async () => {

    await connectTestDB();
  });

  afterAll(async () => {

    await closeTestDB();
  });

  beforeEach(async () => {

    await Promise.all([
      Event.deleteMany({}),
      Menu.deleteMany({}),
      Hotel.deleteMany({}),
      User.deleteMany({})
    ]);

    [owner, other, admin, attendee] =
      await User.create([

        {
          name: 'Organizer One',
          email: 'one@example.test',
          password: 'testpass123',
          role: 'organizer'
        },

        {
          name: 'Organizer Two',
          email: 'two@example.test',
          password: 'testpass123',
          role: 'organizer'
        },

        {
          name: 'Platform Admin',
          email: 'admin@example.test',
          password: 'testpass123',
          role: 'platform_admin'
        },

        {
          name: 'Attendee',
          email: 'attendee@example.test',
          password: 'testpass123',
          role: 'attendee'
        }

      ]);

    hotel = await Hotel.create({
      name: 'Test Hotel',
      location: 'Test Location',
      contact: 'Test Contact',
      createdBy: owner._id
    });

    menu = await Menu.create({
      hotelId: hotel._id,
      name: 'Lunch',
      pricePerPerson: 100,
      type: 'Lunch'
    });
  });

  const validEvent = () => ({

    title: 'Test Event',
    description: 'Test event description',
    category: 'Conference',
    date: '2027-03-01',
    startTime: '10:00',
    endTime: '12:00',
    venueId: String(hotel._id),
    menuId: String(menu._id),
    guestCount: 50

  });

  // CREATE, READ, UPDATE and DELETE
  test('Performs event CRUD operations', async () => {

    const created = await createDraft({
      title: 'Draft Event'
    });

    expect(created.status).toBe(201);

    const id = created.body.data._id;

    const retrieved = await auth(
      'get',
      '/api/events/' + id,
      owner
    );

    expect(retrieved.status).toBe(200);

    const updated = await auth(
      'put',
      '/api/events/' + id,
      owner
    ).send({
      title: 'Updated Event'
    });

    expect(updated.body.data.title)
      .toBe('Updated Event');

    const deleted = await auth(
      'delete',
      '/api/events/' + id,
      owner
    );

    expect(deleted.status).toBe(200);

    expect(await Event.findById(id)).toBeNull();
  });

  // Role and ownership security
  test('Prevents unauthorized event access', async () => {

    const created = await createDraft({
      title: 'Private Event'
    });

    const id = created.body.data._id;

    const attendeeResponse = await auth(
      'post',
      '/api/events',
      attendee
    ).send({});

    expect(attendeeResponse.status).toBe(403);

    const otherOrganizer = await auth(
      'get',
      '/api/events/' + id,
      other
    );

    expect(otherOrganizer.status).toBe(404);

    const moderation = await auth(
      'patch',
      '/api/events/' + id + '/moderation',
      owner
    ).send({
      moderationStatus: 'approved'
    });

    expect(moderation.status).toBe(403);
  });

  // Publish validation and public visibility
  test('Validates publishing and public visibility', async () => {

    const created = await createDraft({
      title: 'Incomplete Event'
    });

    const id = created.body.data._id;

    const invalidPublish = await auth(
      'patch',
      '/api/events/' + id + '/publish',
      owner
    );

    expect(invalidPublish.status).toBe(400);

    const privateEvent = await request(app)
      .get('/api/events/public/' + id);

    expect(privateEvent.status).toBe(404);

    const updated = await auth(
      'put',
      '/api/events/' + id,
      owner
    ).send(validEvent());

    expect(updated.status).toBe(200);

    const published = await auth(
      'patch',
      '/api/events/' + id + '/publish',
      owner
    );

    expect(published.status).toBe(200);

    const publicEvent = await request(app)
      .get('/api/events/public/' + id);

    expect(publicEvent.status).toBe(200);

    expect(publicEvent.body.data.organizerId)
      .toBeUndefined();

    const suspended = await auth(
      'patch',
      '/api/events/' + id + '/moderation',
      admin
    ).send({
      moderationStatus: 'suspended'
    });

    expect(suspended.status).toBe(200);

    const hiddenEvent = await request(app)
      .get('/api/events/public/' + id);

    expect(hiddenEvent.status).toBe(404);
  });

  // Calendar date range and conflicts
  test('Retrieves calendar events and conflicts', async () => {

    await createDraft(validEvent());

    await createDraft({
      ...validEvent(),
      title: 'Overlapping Event',
      startTime: '11:00',
      endTime: '13:00'
    });

    const result = await auth(
      'get',
      '/api/events/calendar?from=2027-03-01&to=2027-03-31',
      owner
    );

    expect(result.status).toBe(200);
    expect(result.body.data).toHaveLength(2);

    expect(
      result.body.data.every(
        event => event.hasConflict
      )
    ).toBe(true);
  });
});