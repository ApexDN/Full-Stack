import { jest } from '@jest/globals';
import request from 'supertest';
import { signToken } from '../services/tokenService.js';

const mockUserState = { findById: jest.fn() };
const mockHotelState = { findById: jest.fn(), exists: jest.fn() };
const mockEventState = { exists: jest.fn() };
const mockHallLayoutState = { findOne: jest.fn(), findOneAndUpdate: jest.fn() };

jest.unstable_mockModule('../models/User.js', () => ({
  User: mockUserState,
  ROLES: ['platform_admin', 'member', 'hotel_admin', 'artist'],
  ARTIST_TYPES: ['Singer', 'Band', 'Dancer', 'DJ', 'Musician', 'Other'],
}));
jest.unstable_mockModule('../models/Hotel.js', () => ({ Hotel: mockHotelState }));
jest.unstable_mockModule('../models/Event.js', () => ({
  Event: mockEventState,
  isDateOnly: () => false,
  publishErrors: () => [],
}));
jest.unstable_mockModule('../models/HallLayout.js', () => ({ HallLayout: mockHallLayoutState }));

const app = (await import('../app.js')).default;

const HOTEL_ADMIN_ID = '665a1f2b8c9d4e0012345676';
const OTHER_HOTEL_ADMIN_ID = '665a1f2b8c9d4e0012345677';
const ORGANIZER_ID = '665a1f2b8c9d4e0012345678';
const PLATFORM_ADMIN_ID = '665a1f2b8c9d4e0012345670';
const ATTENDEE_ID = '665a1f2b8c9d4e0012345679';
const HOTEL_ID = '665a1f2b8c9d4e0012345701';
const HALL_ID = '665a1f2b8c9d4e0012345711';

const USERS = {
  [HOTEL_ADMIN_ID]: { _id: HOTEL_ADMIN_ID, role: 'hotel_admin', hotelId: HOTEL_ID, isActive: true },
  [OTHER_HOTEL_ADMIN_ID]: { _id: OTHER_HOTEL_ADMIN_ID, role: 'hotel_admin', hotelId: '665a1f2b8c9d4e0012345702', isActive: true },
  [ORGANIZER_ID]: { _id: ORGANIZER_ID, role: 'member', isActive: true },
  [PLATFORM_ADMIN_ID]: { _id: PLATFORM_ADMIN_ID, role: 'platform_admin', isActive: true },
  [ATTENDEE_ID]: { _id: ATTENDEE_ID, role: 'artist', isActive: true },
};

const HOTEL = {
  _id: HOTEL_ID,
  halls: {
    id: (id) => (String(id) === HALL_ID ? { _id: HALL_ID, name: 'Grand Hall', width: 1200, height: 800, capacity: 300 } : null),
  },
};

const item = (overrides = {}) => ({
  id: 'table-1',
  type: 'round-table',
  x: 10,
  y: 20,
  w: 100,
  h: 100,
  rotation: 0,
  label: 'Table 1',
  color: '#7d39eb',
  ...overrides,
});

function auth(method, path, userId) {
  return request(app)[method](path).set('Authorization', 'Bearer ' + signToken(USERS[userId]));
}

let saved;

function makeLayout(data) {
  return {
    _id: '665a1f2b8c9d4e0012345801',
    hotelId: HOTEL_ID,
    hallId: HALL_ID,
    canvasWidth: data.canvasWidth ?? 1200,
    canvasHeight: data.canvasHeight ?? 800,
    items: data.items ?? [],
    updatedBy: data.updatedBy ?? null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };
}

const base = `/api/hotels/${HOTEL_ID}/halls/${HALL_ID}/layout`;

beforeEach(() => {
  saved = null;
  mockUserState.findById.mockImplementation((id) => ({
    select: jest.fn().mockResolvedValue(USERS[String(id)] || null),
  }));
  mockHotelState.findById.mockImplementation(async (id) => (String(id) === HOTEL_ID ? HOTEL : null));
  mockEventState.exists.mockResolvedValue(true);
  mockHallLayoutState.findOne.mockImplementation(async () => saved);
  mockHallLayoutState.findOneAndUpdate.mockImplementation(async (_query, update) => {
    saved = makeLayout({ ...update.$setOnInsert, ...update.$set, updatedBy: update.$set.updatedBy });
    return saved;
  });
});

describe('Hall base layout API (no DB)', () => {
  it('requires authentication and proper roles', async () => {
    expect((await request(app).get(base)).status).toBe(401);
    expect((await auth('get', base, ATTENDEE_ID)).status).toBe(403);
    expect((await auth('get', base, OTHER_HOTEL_ADMIN_ID)).status).toBe(403);
    expect((await auth('put', base, ORGANIZER_ID)).status).toBe(403);
    expect((await auth('put', base, OTHER_HOTEL_ADMIN_ID)).status).toBe(403);
  });

  it('lets members read the base map but not modify it', async () => {
    expect((await auth('get', base, ORGANIZER_ID)).status).toBe(200);
    const organizerWrite = await auth('put', base, ORGANIZER_ID).send({ items: [] });
    expect(organizerWrite.status).toBe(403);
  });

  it('returns an empty base layout for a hall with no saved layout', async () => {
    const res = await auth('get', base, HOTEL_ADMIN_ID);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      hotelId: HOTEL_ID,
      hallId: HALL_ID,
      canvasWidth: 1200,
      canvasHeight: 800,
      items: [],
      exists: false,
    });
    expect(res.body.data.hall.name).toBe('Grand Hall');
  });

  it('saves and updates the hall base layout for the authorized hotel admin', async () => {
    const created = await auth('put', base, HOTEL_ADMIN_ID).send({
      canvasWidth: 1400,
      canvasHeight: 900,
      items: [item()],
      status: 'sent',
    });
    expect(created.status).toBe(400);
    expect(created.body.message).toBe('Field is not editable: status');

    const saved1 = await auth('put', base, HOTEL_ADMIN_ID).send({
      canvasWidth: 1400,
      canvasHeight: 900,
      items: [item()],
    });
    expect(saved1.status).toBe(200);
    expect(saved1.body.data).toMatchObject({
      hotelId: HOTEL_ID,
      hallId: HALL_ID,
      canvasWidth: 1400,
      canvasHeight: 900,
      updatedBy: HOTEL_ADMIN_ID,
      exists: true,
    });
    expect(saved1.body.data.items).toEqual([item()]);

    const fetched = await auth('get', base, ORGANIZER_ID);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.items).toEqual([item()]);
    expect(fetched.body.data.canvasWidth).toBe(1400);
  });

  it('rejects invalid items, dimensions, hotels and halls', async () => {
    const badItem = await auth('put', base, HOTEL_ADMIN_ID).send({ items: [item({ w: -5 })] });
    expect(badItem.status).toBe(400);
    expect(badItem.body.message).toContain('non-negative');

    const badCanvas = await auth('put', base, HOTEL_ADMIN_ID).send({ canvasWidth: 0 });
    expect(badCanvas.status).toBe(400);
    expect(badCanvas.body.message).toBe('canvasWidth must be a positive number');

    const badHotel = await auth('get', `/api/hotels/665a1f2b8c9d4e0012345702/halls/${HALL_ID}/layout`, HOTEL_ADMIN_ID);
    expect(badHotel.status).toBe(403);

    const missingHotel = await auth('get', `/api/hotels/665a1f2b8c9d4e0012345799/halls/${HALL_ID}/layout`, PLATFORM_ADMIN_ID);
    expect(missingHotel.status).toBe(404);

    const badHall = await auth('get', `/api/hotels/${HOTEL_ID}/halls/665a1f2b8c9d4e0012345712/layout`, HOTEL_ADMIN_ID);
    expect(badHall.status).toBe(404);
  });

  it('does not allow platform admin to edit the hotel-owned base hall layout', async () => {
    const res = await auth('put', base, PLATFORM_ADMIN_ID).send({ items: [item()] });
    expect(res.status).toBe(403);
    expect((await auth('get', base, PLATFORM_ADMIN_ID)).status).toBe(200);
  });

  it('denies organizers read access to hotel halls they have no event at', async () => {
    mockEventState.exists.mockResolvedValueOnce(false);
    const res = await auth('get', base, ORGANIZER_ID);
    expect(res.status).toBe(403);
  });
});
