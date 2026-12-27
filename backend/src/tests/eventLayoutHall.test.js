import { jest } from '@jest/globals';
import request from 'supertest';
import { signToken } from '../services/tokenService.js';

const mockUserState = { findById: jest.fn() };
const mockEventState = { findOne: jest.fn() };
const mockHotelState = { exists: jest.fn(), findById: jest.fn() };
const mockLayoutState = { find: jest.fn(), findOne: jest.fn(), create: jest.fn() };
const mockEmit = jest.fn();

jest.unstable_mockModule('../models/User.js', () => ({
  User: mockUserState,
  ROLES: ['platform_admin', 'member', 'hotel_admin', 'artist'],
  ARTIST_TYPES: ['Singer', 'Band', 'Dancer', 'DJ', 'Musician', 'Other'],
}));
jest.unstable_mockModule('../models/Event.js', () => ({
  Event: mockEventState,
  isDateOnly: () => false,
  publishErrors: () => [],
}));
jest.unstable_mockModule('../models/Hotel.js', () => ({ Hotel: mockHotelState }));
jest.unstable_mockModule('../models/Layout.js', () => ({ Layout: mockLayoutState }));
jest.unstable_mockModule('../services/eventBus.js', () => ({
  eventBus: { emit: mockEmit, on: jest.fn(), setMaxListeners: jest.fn() },
  emitDomain: jest.fn(),
}));

const app = (await import('../app.js')).default;

const ORGANIZER_ID = '665a1f2b8c9d4e0012345678';
const HOTEL_ADMIN_ID = '665a1f2b8c9d4e0012345676';
const VENUE_ID = '665a1f2b8c9d4e0012345701';
const HALL_ID = '665a1f2b8c9d4e0012345711';
const OTHER_HALL_ID = '665a1f2b8c9d4e0012345712';
const EVENT_ID = '665a1f2b8c9d4e0012345601';
const HOME_EVENT_ID = '665a1f2b8c9d4e0012345604';

const HOTEL = {
  _id: VENUE_ID,
  halls: {
    id: (id) => (String(id) === HALL_ID ? { _id: HALL_ID, name: 'Grand Hall' } : null),
  },
};

const EVENTS = [
  { _id: { toString: () => EVENT_ID }, organizerId: ORGANIZER_ID, venueId: VENUE_ID, hallId: HALL_ID, status: 'published', moderationStatus: 'approved' },
  { _id: { toString: () => HOME_EVENT_ID }, organizerId: ORGANIZER_ID, venueId: null, hallId: null, status: 'draft', moderationStatus: 'pending' },
  { _id: { toString: () => '665a1f2b8c9d4e0012345605' }, organizerId: ORGANIZER_ID, venueId: VENUE_ID, hallId: null, status: 'draft', moderationStatus: 'pending' },
];

const USERS = {
  [ORGANIZER_ID]: { _id: ORGANIZER_ID, role: 'member', isActive: true },
  [HOTEL_ADMIN_ID]: { _id: HOTEL_ADMIN_ID, role: 'hotel_admin', hotelId: VENUE_ID, isActive: true },
};

const item = (overrides = {}) => ({
  id: 'table-1', type: 'round-table', x: 10, y: 20, w: 100, h: 100,
  rotation: 0, label: 'Table 1', color: '#7d39eb', ...overrides,
});

let layouts;

function auth(method, path, userId) {
  return request(app)[method](path).set('Authorization', 'Bearer ' + signToken(USERS[userId]));
}

function matches(doc, query = {}) {
  return Object.entries(query).every(([key, value]) => {
    if (value && typeof value === 'object' && '$nin' in value) return !value.$nin.includes(doc[key]);
    return doc[key] === undefined ? false : String(doc[key]) === String(value);
  });
}

function makeLayout(data) {
  return {
    _id: data._id || '665a1f2b8c9d4e0012345801',
    eventId: String(data.eventId),
    venueId: data.venueId || null,
    hallId: data.hallId || null,
    name: data.name || '',
    canvasWidth: data.canvasWidth ?? 1200,
    canvasHeight: data.canvasHeight ?? 800,
    items: data.items || [],
    status: data.status || 'draft',
    sentAt: data.sentAt || null,
    sentBy: data.sentBy || null,
    set(changes) { Object.assign(this, changes); },
    async save() { return this; },
    async deleteOne() { layouts = layouts.filter((l) => l._id !== this._id); },
  };
}

const base = `/api/events/${EVENT_ID}/layout`;

beforeEach(() => {
  layouts = [];
  mockEmit.mockClear();
  mockUserState.findById.mockImplementation((id) => ({
    select: jest.fn().mockResolvedValue(USERS[String(id)] || null),
  }));
  mockEventState.findOne.mockImplementation(async (query) => EVENTS.find((e) => matches(e, query)) || null);
  mockHotelState.exists.mockResolvedValue(true);
  mockHotelState.findById.mockImplementation((id) => ({
    select: jest.fn().mockResolvedValue(String(id) === VENUE_ID ? HOTEL : null),
  }));
  mockLayoutState.find.mockImplementation((query) => {
    const result = layouts.filter((l) => matches(l, query));
    return { then: (resolve, reject) => Promise.resolve(result).then(resolve, reject), sort: jest.fn().mockResolvedValue(result) };
  });
  mockLayoutState.findOne.mockImplementation((query) => {
    const result = layouts.find((l) => matches(l, query)) || null;
    return { then: (resolve, reject) => Promise.resolve(result).then(resolve, reject), sort: jest.fn().mockResolvedValue(result) };
  });
  mockLayoutState.create.mockImplementation(async (data) => {
    const doc = makeLayout(data);
    layouts.push(doc);
    return doc;
  });
});

describe('Event layout venue/hall separation (no DB)', () => {
  it('supports home/outdoor events without hotel or hall', async () => {
    const homeBase = `/api/events/${HOME_EVENT_ID}/layout`;
    const created = await auth('post', homeBase, ORGANIZER_ID).send({
      canvasWidth: 1000,
      canvasHeight: 700,
      items: [item()],
    });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ venueId: null, hallId: null, canvasWidth: 1000, canvasHeight: 700 });

    const current = await auth('get', `${homeBase}/current`, ORGANIZER_ID);
    expect(current.status).toBe(200);
    expect(current.body.data._id).toBe(created.body.data._id);
  });

  it('accepts a valid hall for the event hotel and rejects mismatched halls', async () => {
    const valid = await auth('post', base, ORGANIZER_ID).send({
      canvasWidth: 1400,
      canvasHeight: 900,
      hallId: HALL_ID,
      items: [item()],
    });
    expect(valid.status).toBe(201);
    expect(valid.body.data).toMatchObject({ venueId: VENUE_ID, hallId: HALL_ID, canvasWidth: 1400, canvasHeight: 900 });

    const invalid = await auth('post', base, ORGANIZER_ID).send({ hallId: OTHER_HALL_ID, items: [item()] });
    expect(invalid.status).toBe(400);
    expect(invalid.body.message).toBe('Layout hall must match the event hall');
  });

  it('rejects a hall that does not belong to the event hotel', async () => {
    const noHallEventBase = '/api/events/665a1f2b8c9d4e0012345605/layout';
    const valid = await auth('post', noHallEventBase, ORGANIZER_ID).send({ hallId: HALL_ID, items: [item()] });
    expect(valid.status).toBe(201);

    const invalid = await auth('post', noHallEventBase, ORGANIZER_ID).send({ hallId: OTHER_HALL_ID, items: [item()] });
    expect(invalid.status).toBe(400);
    expect(invalid.body.message).toBe('Selected hall does not belong to the event hotel');
  });

  it('rejects hall selection on home/outdoor events', async () => {
    const homeBase = `/api/events/${HOME_EVENT_ID}/layout`;
    const res = await auth('post', homeBase, ORGANIZER_ID).send({ hallId: HALL_ID, items: [item()] });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('A hall can only be selected for a hotel event');
  });

  it('keeps event layout writes separate from hotel hall base writes', async () => {
    const eventLayout = await auth('post', base, ORGANIZER_ID).send({ items: [item()] });
    expect(eventLayout.status).toBe(201);
    // Hotel admin can read via event access, but cannot write event layout
    const hotelWrite = await auth('post', base, HOTEL_ADMIN_ID).send({ items: [] });
    expect(hotelWrite.status).toBe(403);
    // Member cannot write hall base layout (verified in hallLayout.test.js)
    expect(layouts[0].eventId).toBe(EVENT_ID);
  });
});
