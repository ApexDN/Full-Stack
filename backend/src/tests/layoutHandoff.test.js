import { jest } from '@jest/globals';
import request from 'supertest';
import { signToken } from '../services/tokenService.js';

const mockUserState = { findById: jest.fn(), find: jest.fn() };
const mockEventState = { findOne: jest.fn() };
const mockHotelState = { findById: jest.fn() };
const mockLayoutState = { findOne: jest.fn() };
const mockHandoffState = { findOne: jest.fn(), create: jest.fn(), find: jest.fn(), findById: jest.fn() };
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
jest.unstable_mockModule('../models/LayoutHandoffRequest.js', () => ({ LayoutHandoffRequest: mockHandoffState }));
jest.unstable_mockModule('../services/eventBus.js', () => ({
  eventBus: { emit: mockEmit, on: jest.fn(), setMaxListeners: jest.fn() },
  emitDomain: jest.fn(),
}));

const app = (await import('../app.js')).default;

const ORGANIZER_ID = '665a1f2b8c9d4e0012345678';
const OTHER_ORGANIZER_ID = '665a1f2b8c9d4e0012345675';
const HOTEL_ADMIN_ID = '665a1f2b8c9d4e0012345676';
const OTHER_HOTEL_ADMIN_ID = '665a1f2b8c9d4e0012345677';
const VENUE_ID = '665a1f2b8c9d4e0012345701';
const OTHER_VENUE_ID = '665a1f2b8c9d4e0012345702';
const HALL_ID = '665a1f2b8c9d4e0012345711';
const EVENT_ID = '665a1f2b8c9d4e0012345601';
const LAYOUT_ID = '665a1f2b8c9d4e0012345801';
const REQUEST_ID = '665a1f2b8c9d4e0012345901';

const USERS = {
  [ORGANIZER_ID]: { _id: ORGANIZER_ID, role: 'member', name: 'Owner', email: 'owner@example.com', isActive: true },
  [OTHER_ORGANIZER_ID]: { _id: OTHER_ORGANIZER_ID, role: 'member', name: 'Other', email: 'other@example.com', isActive: true },
  [HOTEL_ADMIN_ID]: { _id: HOTEL_ADMIN_ID, role: 'hotel_admin', hotelId: VENUE_ID, name: 'Hotel', isActive: true },
  [OTHER_HOTEL_ADMIN_ID]: { _id: OTHER_HOTEL_ADMIN_ID, role: 'hotel_admin', hotelId: OTHER_VENUE_ID, name: 'Other Hotel', isActive: true },
};

const EVENTS = {
  [EVENT_ID]: {
    _id: { toString: () => EVENT_ID },
    organizerId: ORGANIZER_ID,
    venueId: VENUE_ID,
    hallId: HALL_ID,
    title: 'Gala',
    date: new Date('2026-12-25'),
    guestCount: 120,
    status: 'published',
    moderationStatus: 'approved',
  },
};

const HOTEL = {
  _id: VENUE_ID,
  name: 'Grand Hall',
  halls: { id: (id) => (String(id) === HALL_ID ? { _id: HALL_ID, name: 'Hall A' } : null) },
};

function auth(method, path, userId) {
  return request(app)[method](path).set('Authorization', 'Bearer ' + signToken(USERS[userId]));
}

let requests;
let layout;

function makeRequestDoc(data) {
  const doc = {
    _id: data._id || REQUEST_ID,
    eventId: data.eventId || { _id: EVENT_ID, title: 'Gala', date: new Date('2026-12-25'), guestCount: 120 },
    layoutId: data.layoutId || LAYOUT_ID,
    hotelId: data.hotelId || { _id: VENUE_ID, name: 'Grand Hall' },
    hallId: data.hallId || HALL_ID,
    organizerId: data.organizerId || { _id: ORGANIZER_ID, name: 'Owner', email: 'owner@example.com' },
    status: data.status || 'pending',
    note: data.note || '',
    requestedAt: data.requestedAt || new Date('2026-01-01'),
    respondedAt: data.respondedAt || null,
    respondedBy: data.respondedBy || null,
    createdAt: data.createdAt || new Date('2026-01-01'),
    updatedAt: data.updatedAt || new Date('2026-01-01'),
    async save() { return this; },
    toObject() { return { ...this }; },
  };
  return doc;
}

beforeEach(() => {
  requests = [];
  layout = { _id: LAYOUT_ID, eventId: EVENT_ID, venueId: VENUE_ID, hallId: HALL_ID, items: [{ id: 't1' }] };
  mockEmit.mockClear();

  mockUserState.findById.mockImplementation((id) => ({
    select: jest.fn().mockResolvedValue(USERS[String(id)] || null),
  }));
  mockUserState.find.mockImplementation(() => ({
    select: jest.fn().mockResolvedValue([{ _id: HOTEL_ADMIN_ID }]),
  }));
  mockEventState.findOne.mockImplementation(async (query) => {
    const event = EVENTS[String(query._id)];
    if (!event) return null;
    if (query.organizerId && String(query.organizerId) !== String(event.organizerId)) return null;
    if (query.venueId && String(query.venueId) !== String(event.venueId)) return null;
    return event;
  });
  mockHotelState.findById.mockImplementation(() => ({
    select: jest.fn().mockResolvedValue(HOTEL),
  }));
  mockLayoutState.findOne.mockImplementation(() => ({
    sort: jest.fn().mockResolvedValue(layout),
  }));
  mockHandoffState.findOne.mockResolvedValue(null);
  mockHandoffState.create.mockImplementation(async (data) => makeRequestDoc(data));
  mockHandoffState.find.mockImplementation((query) => {
    const result = requests.filter((r) => String(r.hotelId?._id || r.hotelId) === String(query.hotelId || VENUE_ID));
    const chain = {
      sort: jest.fn().mockReturnThis(),
      populate: jest.fn().mockReturnThis(),
      then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
    };
    return chain;
  });
  mockHandoffState.findById.mockImplementation((id) => ({
    populate: jest.fn().mockReturnThis(),
    then: (resolve, reject) => Promise.resolve(requests.find((r) => String(r._id) === String(id)) || null).then(resolve, reject),
  }));
});

describe('Layout handoff API (no DB)', () => {
  const createPath = `/api/events/${EVENT_ID}/handoff-requests`;

  it('allows a member to create a handoff request and notifies hotel admins', async () => {
    const res = await auth('post', createPath, ORGANIZER_ID).send({ note: 'Please review' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      eventId: EVENT_ID,
      hotelId: VENUE_ID,
      hallId: HALL_ID,
      organizerId: ORGANIZER_ID,
      status: 'pending',
      note: 'Please review',
    });

    expect(mockEmit).toHaveBeenCalledWith('layout.handoff.requested', expect.objectContaining({
      eventId: EVENT_ID,
      hotelId: VENUE_ID,
      organizerId: ORGANIZER_ID,
      recipientUserIds: [HOTEL_ADMIN_ID],
      action: 'requested',
    }));
  });

  it('blocks unauthorized/invalid handoff creation and duplicate pending requests', async () => {
    expect((await auth('post', createPath, OTHER_ORGANIZER_ID).send({})).status).toBe(404);
    expect((await auth('post', createPath, HOTEL_ADMIN_ID).send({})).status).toBe(403);

    mockHandoffState.findOne.mockResolvedValueOnce({ _id: REQUEST_ID, status: 'pending' });
    const dup = await auth('post', createPath, ORGANIZER_ID).send({});
    expect(dup.status).toBe(409);
  });

  it('requires a saved non-empty event layout before handoff', async () => {
    layout = { _id: LAYOUT_ID, items: [] };
    mockLayoutState.findOne.mockImplementation(() => ({ sort: jest.fn().mockResolvedValue(layout) }));
    const res = await auth('post', createPath, ORGANIZER_ID).send({});
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/non-empty event layout/i);
  });

  it('lets hotel admin list and respond, but only for their own hotel and pending requests', async () => {
    const pending = makeRequestDoc({ status: 'pending' });
    requests.push(pending);

    const list = await auth('get', '/api/hotel/handoff-requests?status=pending', HOTEL_ADMIN_ID);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].status).toBe('pending');

    const forbidden = await auth('get', '/api/hotel/handoff-requests', OTHER_HOTEL_ADMIN_ID);
    expect(forbidden.status).toBe(200);
    expect(forbidden.body.data).toHaveLength(0);

    const wrongHotelAccept = await auth('patch', `/api/hotel/handoff-requests/${REQUEST_ID}/accept`, OTHER_HOTEL_ADMIN_ID);
    expect(wrongHotelAccept.status).toBe(403);

    const accepted = await auth('patch', `/api/hotel/handoff-requests/${REQUEST_ID}/accept`, HOTEL_ADMIN_ID);
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.status).toBe('accepted');
    expect(mockEmit).toHaveBeenCalledWith('layout.handoff.responded', expect.objectContaining({
      organizerId: ORGANIZER_ID,
      hotelId: VENUE_ID,
      action: 'accepted',
    }));
    expect(mockEmit).toHaveBeenCalledWith('notification.new', expect.objectContaining({
      userId: ORGANIZER_ID,
      type: 'layout-handoff',
      action: 'accepted',
    }));

    const second = await auth('patch', `/api/hotel/handoff-requests/${REQUEST_ID}/reject`, HOTEL_ADMIN_ID);
    expect(second.status).toBe(409);
  });

  it('does not allow accepting a handoff to change layout ownership', async () => {
    const pending = makeRequestDoc({ status: 'pending' });
    requests.push(pending);
    const res = await auth('patch', `/api/hotel/handoff-requests/${REQUEST_ID}/accept`, HOTEL_ADMIN_ID);
    expect(res.status).toBe(200);
    // no layout/hall layout model writes were possible; only request save + events emitted
    expect(mockLayoutState.findOne).toHaveBeenCalled();
    expect(mockEmit).not.toHaveBeenCalledWith('hallLayout.updated', expect.anything());
  });
});
