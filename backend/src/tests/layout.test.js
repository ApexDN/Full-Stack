import { jest } from '@jest/globals';
import request from 'supertest';
import { signToken } from '../services/tokenService.js';

const mockUserState = { findById: jest.fn() };
const mockEventState = { findOne: jest.fn() };
const mockHotelState = { exists: jest.fn() };
const mockHallLayoutState = { findOne: jest.fn() };
const mockLayoutState = {
  find: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn(),
};
const mockEmit = jest.fn();
const mockSendMail = jest.fn();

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
jest.unstable_mockModule('../models/Hotel.js', () => ({
  Hotel: mockHotelState,
}));
jest.unstable_mockModule('../models/HallLayout.js', () => ({
  HallLayout: mockHallLayoutState,
}));
jest.unstable_mockModule('../models/Layout.js', () => ({
  Layout: mockLayoutState,
}));
jest.unstable_mockModule('../services/eventBus.js', () => ({
  eventBus: { emit: mockEmit, on: jest.fn(), setMaxListeners: jest.fn() },
  emitDomain: jest.fn(),
}));
jest.unstable_mockModule('../services/mailService.js', () => ({
  sendMail: mockSendMail,
  buildBrandedEmail: jest.fn(() => '<html></html>'),
  formatEmailDateTime: jest.fn((value) => String(value)),
}));

const app = (await import('../app.js')).default;

const ORGANIZER_ID = '665a1f2b8c9d4e0012345678';
const OTHER_ORGANIZER_ID = '665a1f2b8c9d4e0012345675';
const HOTEL_ADMIN_ID = '665a1f2b8c9d4e0012345676';
const ATTENDEE_ID = '665a1f2b8c9d4e0012345679';
const VENUE_ID = '665a1f2b8c9d4e0012345701';
const OTHER_VENUE_ID = '665a1f2b8c9d4e0012345702';
const HALL_ID = '665a1f2b8c9d4e0012345711';
const EVENT_ID = '665a1f2b8c9d4e0012345601';
const DRAFT_EVENT_ID = '665a1f2b8c9d4e0012345602';
const NO_VENUE_EVENT_ID = '665a1f2b8c9d4e0012345603';
const LAYOUT_ID = '665a1f2b8c9d4e0012345801';

const item = (overrides = {}) => ({
  id: 'table-1',
  type: 'table',
  x: 10,
  y: 20,
  w: 4,
  h: 2,
  rotation: 0,
  label: 'Table 1',
  color: '#ffffff',
  ...overrides,
});

const walls = [
  { id: 'w1', x1: 0, y1: 0, x2: 10, y2: 0, lengthMeters: 10 },
  { id: 'w2', x1: 10, y1: 0, x2: 10, y2: 6, lengthMeters: 6 },
  { id: 'w3', x1: 10, y1: 6, x2: 0, y2: 6, lengthMeters: 10 },
  { id: 'w4', x1: 0, y1: 6, x2: 0, y2: 0, lengthMeters: 6 },
];

const EVENTS = [
  {
    _id: { toString: () => EVENT_ID },
    organizerId: ORGANIZER_ID,
    venueId: VENUE_ID,
    hallId: HALL_ID,
    status: 'published',
    moderationStatus: 'approved',
  },
  {
    _id: { toString: () => DRAFT_EVENT_ID },
    organizerId: ORGANIZER_ID,
    venueId: VENUE_ID,
    hallId: null,
    status: 'draft',
    moderationStatus: 'pending',
  },
  {
    _id: { toString: () => NO_VENUE_EVENT_ID },
    organizerId: ORGANIZER_ID,
    venueId: null,
    hallId: null,
    status: 'draft',
    moderationStatus: 'pending',
  },
];

const USERS = {
  [ORGANIZER_ID]: { _id: ORGANIZER_ID, role: 'member', name: 'Owner', isActive: true },
  [OTHER_ORGANIZER_ID]: { _id: OTHER_ORGANIZER_ID, role: 'member', name: 'Other', isActive: true },
  [HOTEL_ADMIN_ID]: { _id: HOTEL_ADMIN_ID, role: 'hotel_admin', hotelId: VENUE_ID, name: 'Hotel', isActive: true },
  [ATTENDEE_ID]: { _id: ATTENDEE_ID, role: 'member', name: 'Member', isActive: true },
};

let layouts;

function user(id) {
  return USERS[id];
}

function auth(method, path, userId) {
  return request(app)[method](path).set('Authorization', 'Bearer ' + signToken(user(userId)));
}

function matches(doc, query = {}) {
  return Object.entries(query).every(([key, value]) => {
    if (value && typeof value === 'object' && '$nin' in value) {
      return !value.$nin.includes(doc[key]);
    }
    return doc[key] === undefined ? false : String(doc[key]) === String(value);
  });
}

function makeLayout(data) {
  return {
    _id: data._id || LAYOUT_ID,
    eventId: String(data.eventId),
    venueId: data.venueId ? String(data.venueId) : null,
    hallId: data.hallId ? String(data.hallId) : null,
    name: data.name || '',
    widthMeters: data.widthMeters ?? null,
    heightMeters: data.heightMeters ?? null,
    walls: data.walls || [],
    items: data.items || [],
    status: data.status || 'draft',
    sentAt: data.sentAt || null,
    sentBy: data.sentBy || null,
    set(changes) {
      Object.assign(this, changes);
    },
    async save() {
      return this;
    },
    async deleteOne() {
      layouts = layouts.filter((layout) => layout._id !== this._id);
    },
    toObject() {
      return {
        _id: this._id,
        eventId: this.eventId,
        venueId: this.venueId,
        hallId: this.hallId,
        widthMeters: this.widthMeters,
        heightMeters: this.heightMeters,
        walls: this.walls,
        items: this.items,
      };
    },
  };
}

beforeEach(() => {
  layouts = [];
  mockEmit.mockClear();
  mockSendMail.mockClear();

  mockUserState.findById.mockImplementation((id) => ({
    select: jest.fn().mockResolvedValue(USERS[String(id)] || null),
  }));

  mockEventState.findOne.mockImplementation(async (query) => {
    return EVENTS.find((event) => matches(event, query)) || null;
  });

  mockHotelState.exists.mockResolvedValue(true);
  mockHallLayoutState.findOne.mockReturnValue({
    select: jest.fn().mockResolvedValue({ walls }),
  });

  mockLayoutState.find.mockImplementation((query) => {
    const result = layouts.filter((layout) => matches(layout, query));
    return {
      then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
      sort: jest.fn().mockResolvedValue(result),
    };
  });

  mockLayoutState.findOne.mockImplementation((query) => {
    const result = layouts.find((layout) => matches(layout, query)) || null;
    return {
      then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
      sort: jest.fn().mockResolvedValue(result),
    };
  });

  mockLayoutState.create.mockImplementation(async (data) => {
    const doc = makeLayout(data);
    layouts.push(doc);
    return doc;
  });
});

describe('Layout API (no DB)', () => {
  const base = `/api/events/${EVENT_ID}/layout`;

  it('requires authentication and rejects attendees', async () => {
    const unauthenticated = await request(app).get(base);
    expect(unauthenticated.status).toBe(401);

    const attendee = await auth('get', base, ATTENDEE_ID);
    expect(attendee.status).toBe(404);
  });

  it('enforces Event access for layout reads and writes', async () => {
    const other = await auth('get', base, OTHER_ORGANIZER_ID);
    expect(other.status).toBe(404);

    const hotelRead = await auth('get', base, HOTEL_ADMIN_ID);
    expect(hotelRead.status).toBe(200);

    const hotelDraft = await auth('get', `/api/events/${DRAFT_EVENT_ID}/layout`, HOTEL_ADMIN_ID);
    expect(hotelDraft.status).toBe(404);

    const hotelWrite = await auth('post', base, HOTEL_ADMIN_ID).send({ items: [] });
    expect(hotelWrite.status).toBe(403);
  });

  it('creates a draft layout with validated items and server-controlled fields', async () => {
    const response = await auth('post', base, ORGANIZER_ID).send({
      name: 'Main Hall',
      items: [item(), item({ id: 'stage-1', type: 'stage', rotation: 90 })],
      status: 'sent',
      sentAt: '2026-01-01T00:00:00.000Z',
    });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Field is not editable: status');

    const created = await auth('post', base, ORGANIZER_ID).send({
      name: 'Main Hall',
      items: [item()],
      venueId: VENUE_ID,
    });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      eventId: EVENT_ID,
      venueId: VENUE_ID,
      name: 'Main Hall',
      status: 'draft',
      sentAt: null,
      sentBy: null,
    });
    expect(created.body.data.items).toHaveLength(1);
  });

  it('rejects invalid geometry and mismatched venues', async () => {
    const badItem = await auth('post', base, ORGANIZER_ID).send({
      items: [item({ w: -1 })],
    });
    expect(badItem.status).toBe(400);
    expect(badItem.body.message).toContain('non-negative');

    const badVenue = await auth('post', base, ORGANIZER_ID).send({
      items: [item()],
      venueId: OTHER_VENUE_ID,
    });
    expect(badVenue.status).toBe(400);
    expect(badVenue.body.message).toBe('Layout venue must match the event venue');
  });

  it('updates and deletes draft layouts but protects sent layouts', async () => {
    const created = await auth('post', base, ORGANIZER_ID).send({ items: [item()] });
    const id = created.body.data._id;

    const updated = await auth('put', `${base}/${id}`, ORGANIZER_ID).send({
      items: [item({ label: 'Renamed' })],
    });
    expect(updated.status).toBe(200);
    expect(updated.body.data.items[0].label).toBe('Renamed');

    layouts[0].status = 'sent';

    const editSent = await auth('put', `${base}/${id}`, ORGANIZER_ID).send({ name: 'Nope' });
    expect(editSent.status).toBe(409);

    const deleteSent = await auth('delete', `${base}/${id}`, ORGANIZER_ID);
    expect(deleteSent.status).toBe(409);

    layouts[0].status = 'draft';
    const deleted = await auth('delete', `${base}/${id}`, ORGANIZER_ID);
    expect(deleted.status).toBe(200);
    expect(layouts).toHaveLength(0);
  });

  it('sends a layout and emits layout.sent to authorized recipients only', async () => {
    const created = await auth('post', base, ORGANIZER_ID).send({ items: [item()] });
    const id = created.body.data._id;

    const sent = await auth('post', `${base}/send`, ORGANIZER_ID).send({ layoutId: id });
    expect(sent.status).toBe(200);
    expect(sent.body.data).toMatchObject({
      status: 'sent',
      sentBy: ORGANIZER_ID,
    });
    expect(sent.body.data.sentAt).toEqual(expect.any(String));

    expect(mockEmit).toHaveBeenCalledTimes(1);
    const [eventName, payload] = mockEmit.mock.calls[0];
    expect(eventName).toBe('layout.sent');
    expect(payload).toMatchObject({
      eventId: EVENT_ID,
      venueId: VENUE_ID,
      entityId: id,
      action: 'sent',
      actor: { userId: ORGANIZER_ID, role: 'member' },
      timestamp: expect.any(String),
    });
    expect(payload.data.items).toEqual([item()]);
    expect(JSON.stringify(payload)).not.toContain('password');
  });

  it('emails a saved own-place floor plan as a JSON attachment', async () => {
    const home = `/api/events/${NO_VENUE_EVENT_ID}/layout`;
    const created = await auth('post', home, ORGANIZER_ID).send({
      widthMeters: 10,
      heightMeters: 6,
      canvasWidth: 500,
      canvasHeight: 300,
      walls,
      items: [item()],
    });
    expect(created.status).toBe(201);

    const sent = await auth('post', `${home}/email`, ORGANIZER_ID).send({
      layoutId: created.body.data._id,
      email: 'venue@example.com',
    });
    expect(sent.status).toBe(200);
    expect(mockSendMail).toHaveBeenCalledWith(expect.objectContaining({
      to: 'venue@example.com',
      attachments: [expect.objectContaining({ filename: 'event-floor-plan.json' })],
    }));

    const invalid = await auth('post', `${home}/email`, ORGANIZER_ID).send({
      layoutId: created.body.data._id,
      email: 'not-an-email',
    });
    expect(invalid.status).toBe(400);
  });

  it('refuses to send empty layouts or layouts for events without a venue', async () => {
    const emptyLayout = await auth('post', base, ORGANIZER_ID).send({ items: [] });
    expect(emptyLayout.status).toBe(201);

    const empty = await auth('post', `${base}/send`, ORGANIZER_ID).send({});
    expect(empty.status).toBe(400);
    expect(empty.body.message).toBe('Cannot send an empty layout');

    const noVenue = await auth('post', `/api/events/${NO_VENUE_EVENT_ID}/layout`, ORGANIZER_ID).send({
      items: [item()],
    });
    expect(noVenue.status).toBe(201);

    const sendNoVenue = await auth('post', `/api/events/${NO_VENUE_EVENT_ID}/layout/send`, ORGANIZER_ID).send({});
    expect(sendNoVenue.status).toBe(400);
    expect(sendNoVenue.body.message).toBe('Event has no venue to send the layout to');
  });
});
