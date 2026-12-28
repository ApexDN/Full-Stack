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
    id: (id) => (String(id) === HALL_ID ? { _id: HALL_ID, name: 'Grand Hall', width: 20, height: 10, capacity: 300 } : null),
  },
};

const wall = (id, x1, y1, x2, y2) => ({
  id,
  x1,
  y1,
  x2,
  y2,
  lengthMeters: Number(Math.hypot(x2 - x1, y2 - y1).toFixed(2)),
});

const hallWalls = [
  wall('wall-1', 0, 0, 20, 0),
  wall('wall-2', 20, 0, 20, 10),
  wall('wall-3', 20, 10, 0, 10),
  wall('wall-4', 0, 10, 0, 0),
];

const hallDimensions = {
  widthMeters: 20,
  heightMeters: 10,
};

const invalidWall = (overrides = {}) => ({
  id: 'wall-bad',
  x1: 0,
  y1: 0,
  x2: 20,
  y2: 0,
  lengthMeters: 19,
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
    widthMeters: data.widthMeters,
    heightMeters: data.heightMeters,
    walls: data.walls ?? [],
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
      widthMeters: 20,
      heightMeters: 10,
      walls: [],
      exists: false,
    });
    expect(res.body.data.hall.name).toBe('Grand Hall');
  });

  it('saves and updates the hall base layout for the authorized hotel admin', async () => {
    const created = await auth('put', base, HOTEL_ADMIN_ID).send({
      ...hallDimensions,
      walls: hallWalls,
      status: 'sent',
    });
    expect(created.status).toBe(400);
    expect(created.body.message).toBe('Field is not editable: status');

    const saved1 = await auth('put', base, HOTEL_ADMIN_ID).send({
      widthMeters: 24,
      heightMeters: 14,
      walls: hallWalls,
    });
    expect(saved1.status).toBe(200);
    expect(saved1.body.data).toMatchObject({
      hotelId: HOTEL_ID,
      hallId: HALL_ID,
      widthMeters: 24,
      heightMeters: 14,
      updatedBy: HOTEL_ADMIN_ID,
      exists: true,
    });
    expect(saved1.body.data.walls).toEqual(hallWalls);

    const fetched = await auth('get', base, ORGANIZER_ID);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.walls).toEqual(hallWalls);
    expect(fetched.body.data.widthMeters).toBe(24);
  });

  it('rejects furniture fields, invalid walls, dimensions, hotels and halls', async () => {
    const furniture = await auth('put', base, HOTEL_ADMIN_ID).send({ items: [] });
    expect(furniture.status).toBe(400);
    expect(furniture.body.message).toBe('Field is not editable: items');

    const badWall = await auth('put', base, HOTEL_ADMIN_ID).send({
      ...hallDimensions,
      walls: [invalidWall()],
    });
    expect(badWall.status).toBe(400);
    expect(badWall.body.message).toContain('lengthMeters must match');

    const badDimensions = await auth('put', base, HOTEL_ADMIN_ID).send({
      widthMeters: 0,
      heightMeters: 10,
      walls: hallWalls,
    });
    expect(badDimensions.status).toBe(400);
    expect(badDimensions.body.message).toBe('widthMeters must be between 1 and 500 metres');

    const badHotel = await auth('get', `/api/hotels/665a1f2b8c9d4e0012345702/halls/${HALL_ID}/layout`, HOTEL_ADMIN_ID);
    expect(badHotel.status).toBe(403);

    const missingHotel = await auth('get', `/api/hotels/665a1f2b8c9d4e0012345799/halls/${HALL_ID}/layout`, PLATFORM_ADMIN_ID);
    expect(missingHotel.status).toBe(404);

    const badHall = await auth('get', `/api/hotels/${HOTEL_ID}/halls/665a1f2b8c9d4e0012345712/layout`, HOTEL_ADMIN_ID);
    expect(badHall.status).toBe(404);
  });

  it('does not allow platform admin to edit the hotel-owned base hall layout', async () => {
    const res = await auth('put', base, PLATFORM_ADMIN_ID).send({
      ...hallDimensions,
      walls: hallWalls,
    });
    expect(res.status).toBe(403);
    expect((await auth('get', base, PLATFORM_ADMIN_ID)).status).toBe(200);
  });

  it('denies organizers read access to hotel halls they have no event at', async () => {
    mockEventState.exists.mockResolvedValueOnce(false);
    const res = await auth('get', base, ORGANIZER_ID);
    expect(res.status).toBe(403);
  });
});
