import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app.js';
import { config } from '../config/env.js';
import { connectTestDB, closeTestDB } from './setup.js';
import { User } from '../models/User.js';
import { Hotel } from '../models/Hotel.js';
import { Event } from '../models/Event.js';
import { Layout } from '../models/Layout.js';
import { TicketTier } from '../models/TicketTier.js';
import { Order } from '../models/Order.js';

beforeAll(connectTestDB, 60000);
afterAll(closeTestDB);

const user = (role, n, extra) => User.create({ name: n, email: `${n}@t.com`, password: 'Passw0rd!23', role, ...extra });
const get = (url, u) => request(app).get(url).set('Authorization', `Bearer ${jwt.sign({ id: u._id }, config.jwtSecret)}`);

test('report and handoffs are scoped to their owners', async () => {
  const org = await user('organizer', 'org');
  const hotel = await Hotel.create({ name: 'H', location: 'L', contact: 'c', createdBy: org._id });
  const other = await Hotel.create({ name: 'O', location: 'L', contact: 'c', createdBy: org._id });
  const admin = await user('hotel_admin', 'a', { hotelId: hotel._id });
  const stranger = await user('hotel_admin', 'b', { hotelId: other._id });
  const event = await Event.create({ title: 'E', description: 'd', category: 'c', date: new Date('2027-01-01'), startTime: '10:00', endTime: '11:00', venueId: hotel._id, guestCount: 5, organizerId: org._id, status: 'published' });
  await Layout.create({ eventId: event._id, venueId: hotel._id, status: 'sent', sentAt: new Date() });
  const tier = await TicketTier.create({ eventId: event._id, name: 'A', price: 100, quantity: 10, sold: 3 });
  await Order.create({ eventId: event._id, tierId: tier._id, userId: org._id, quantity: 3, unitPrice: 100, total: 300, attendee: { name: 'n', email: 'n@t.com' } });

  const report = `/api/events/${event._id}/report`;
  const res = await get(report, org);
  expect(res.status).toBe(200);
  expect(res.body.data.finance.profit).toBe(300);
  expect((await get(report, admin)).status).toBe(403);
  expect((await get('/api/hotel/handoffs', admin)).body.data).toHaveLength(1);
  expect((await get('/api/hotel/handoffs', stranger)).body.data).toHaveLength(0);
});
