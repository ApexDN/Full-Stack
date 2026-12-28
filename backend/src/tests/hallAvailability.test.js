import { jest } from '@jest/globals';
import request from 'supertest';
import { signToken } from '../services/tokenService.js';

const mockUserState = { findById: jest.fn() };
const mockHotelState = { findById: jest.fn() };
const mockEventState = { findById: jest.fn(), find: jest.fn() };
const mockHallBookingState = { find: jest.fn() };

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
jest.unstable_mockModule('../models/HallBooking.js', () => ({
  HallBooking: mockHallBookingState,
}));

const app = (await import('../app.js')).default;

const OWNER_ID = '665a1f2b8c9d4e0012345678';
const OTHER_OWNER_ID = '665a1f2b8c9d4e0012345675';
const HOTEL_ID = '665a1f2b8c9d4e0012345701';
const EVENT_ID = '665a1f2b8c9d4e0012345601';
const HALL_IDS = [
  '665a1f2b8c9d4e0012345711',
  '665a1f2b8c9d4e0012345712',
  '665a1f2b8c9d4e0012345713',
  '665a1f2b8c9d4e0012345714',
];

const users = {
  [OWNER_ID]: { _id: OWNER_ID, role: 'member', isActive: true },
  [OTHER_OWNER_ID]: { _id: OTHER_OWNER_ID, role: 'member', isActive: true },
};

const event = {
  _id: EVENT_ID,
  organizerId: OWNER_ID,
  venueId: HOTEL_ID,
  date: new Date('2027-03-01T00:00:00.000Z'),
  guestCount: 60,
};

const hotel = {
  _id: HOTEL_ID,
  halls: [
    { _id: HALL_IDS[0], name: 'Available Hall', capacity: 100, status: 'Available' },
    { _id: HALL_IDS[1], name: 'Manually Booked Hall', capacity: 100, status: 'Available' },
    { _id: HALL_IDS[2], name: 'Event Booked Hall', capacity: 100, status: 'Available' },
    { _id: HALL_IDS[3], name: 'Small Hall', capacity: 50, status: 'Available' },
  ],
};

function auth(path, userId) {
  return request(app).get(path).set('Authorization', `Bearer ${signToken(users[userId])}`);
}

function selectedRows(rows) {
  return { select: () => ({ lean: async () => rows }) };
}

beforeEach(() => {
  mockUserState.findById.mockImplementation((id) => ({
    select: jest.fn().mockResolvedValue(users[String(id)] || null),
  }));
  mockHotelState.findById.mockResolvedValue(hotel);
  mockEventState.findById.mockResolvedValue(event);
  mockHallBookingState.find.mockReturnValue(selectedRows([{ hallId: HALL_IDS[1] }]));
  mockEventState.find.mockReturnValue(selectedRows([{ hallId: HALL_IDS[2] }]));
});

describe('Hotel hall availability API (no DB)', () => {
  const path = `/api/hotels/${HOTEL_ID}/hall-availability?eventId=${EVENT_ID}`;

  it('returns availability without exposing booking details', async () => {
    const response = await auth(path, OWNER_ID);
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      date: '2027-03-01',
      guestCount: 60,
    });
    expect(response.body.data.halls.map((hall) => [hall.name, hall.available, hall.reason])).toEqual([
      ['Available Hall', true, null],
      ['Manually Booked Hall', false, 'Already booked for this date'],
      ['Event Booked Hall', false, 'Already booked for this date'],
      ['Small Hall', false, 'Capacity too small'],
    ]);
    expect(JSON.stringify(response.body)).not.toMatch(/contactPerson|contactNumber/);
  });

  it('does not disclose hotel availability for another organizer event', async () => {
    mockEventState.findById.mockResolvedValueOnce({ ...event, organizerId: OWNER_ID });
    const response = await auth(path, OTHER_OWNER_ID);
    expect(response.status).toBe(404);
  });
});
