import request from 'supertest';
import app from '../app.js';
import { signToken } from '../services/tokenService.js';
import { connectTestDB, closeTestDB } from './setup.js';
import { User } from '../models/User.js';
import { Hotel } from '../models/Hotel.js';
import { Event } from '../models/Event.js';
import { Layout } from '../models/Layout.js';
import { LayoutHandoffRequest } from '../models/LayoutHandoffRequest.js';
import { TicketTier } from '../models/TicketTier.js';
import { Order } from '../models/Order.js';
import { Ticket } from '../models/Ticket.js';

beforeAll(connectTestDB, 60000);
afterAll(closeTestDB);

const make = (role, n, extra) => User.create({ name: n, email: `${n}@x.com`, password: 'Passw0rd!23', role, ...extra });
const call = (method, url, u) => request(app)[method](url).set('Authorization', `Bearer ${signToken(u)}`);

test('report money and check-ins, handoff queue, halls and bookings', async () => {
  const org = await make('member', 'org');
  const otherOrg = await make('member', 'org2');
  const hotel = await Hotel.create({ name: 'H', location: 'L', contact: 'c', createdBy: org._id, halls: [{ name: 'Main', capacity: 200 }] });
  const admin = await make('hotel_admin', 'adm', { hotelId: hotel._id });
  const stranger = await make('hotel_admin', 'str', { hotelId: (await Hotel.create({ name: 'O', location: 'L', contact: 'c', createdBy: org._id }))._id });
  const hallId = hotel.halls[0]._id;
  const event = await Event.create({ title: 'E', description: 'd', category: 'c', date: new Date('2027-03-01'), startTime: '10:00', endTime: '11:00', venueId: hotel._id, hallId, guestCount: 100, organizerId: org._id, status: 'published' });
  const availabilityUrl = `/api/hotels/${hotel._id}/hall-availability?eventId=${event._id}`;
  const hallAvailability = await call('get', availabilityUrl, org);
  expect(hallAvailability.status).toBe(200);
  expect(hallAvailability.body.data.halls[0]).toMatchObject({
    _id: String(hallId),
    available: true,
    capacity: 200,
  });
  expect((await call('get', availabilityUrl, otherOrg)).status).toBe(404);

  const tier = await TicketTier.create({ eventId: event._id, name: 'A', price: 1000, quantity: 50, sold: 2 });
  const base = { eventId: event._id, tierId: tier._id, userId: org._id, attendee: { name: 'n', email: 'n@x.com' } };
  const order = await Order.create({ ...base, quantity: 2, unitPrice: 1000, discountPercent: 10, total: 1800 });
  await Order.create({ ...base, quantity: 1, unitPrice: 1000, total: 1000, status: 'cancelled' });
  const ticket = { orderId: order._id, eventId: event._id, tierId: tier._id, userId: org._id, holderName: 'n' };
  await Ticket.create([{ ...ticket, code: 'A1', checkedInAt: new Date() }, { ...ticket, code: 'A2' }]);
  const layout = await Layout.create({ eventId: event._id, venueId: hotel._id, items: [{ id: '1', type: 'table', x: 0, y: 0, w: 1, h: 1 }] });
  const handoff = await LayoutHandoffRequest.create({ eventId: event._id, layoutId: layout._id, hotelId: hotel._id, hallId, organizerId: org._id });

  const url = `/api/events/${event._id}/report`;
  const report = (await call('get', url, org)).body.data;
  expect(report.finance.revenue).toBe(1800);
  expect(report.tickets).toMatchObject({ sold: 2, capacity: 50, checkIns: 1 });
  expect(report.performerBookings).toEqual({ total: 0, confirmed: 0 });
  expect(report.floorPlan.items).toHaveLength(1);
  expect((await call('get', url, otherOrg)).status).toBe(404);
  expect((await call('get', url, admin)).status).toBe(403);

  const queue = (await call('get', '/api/hotel/handoffs', admin)).body.data;
  expect(queue).toHaveLength(1);
  expect(queue[0]).toMatchObject({ status: 'pending', requestId: String(handoff._id), hall: 'Main' });
  expect((await call('get', '/api/hotel/handoffs', stranger)).body.data).toHaveLength(0);

  const hotelUrl = `/api/hotels/${hotel._id}`;
  const saved = await call('put', hotelUrl, admin).send({ email: 'a@b.lk', approvalStatus: 'approved', halls: [{ _id: hallId, name: 'Main', capacity: 200, facilities: ['Stage'], status: 'Maintenance' }] });
  expect(saved.body.data).toMatchObject({ email: 'a@b.lk', approvalStatus: 'pending' });
  expect(saved.body.data.halls[0]).toMatchObject({ _id: String(hallId), facilities: ['Stage'], status: 'Maintenance' });
  expect((await call('put', hotelUrl, admin).send({ halls: [] })).status).toBe(409);
  const maintenanceAvailability = await call('get', availabilityUrl, org);
  expect(maintenanceAvailability.body.data.halls[0]).toMatchObject({
    available: false,
    reason: 'Maintenance',
  });

  const bookings = `${hotelUrl}/hall-bookings`;
  const body = { hallId: String(hallId), eventName: 'W', date: '2027-04-01', guestCount: 10, contactPerson: 'p', contactNumber: '077' };
  const made = await call('post', bookings, admin).send(body);
  expect(made.status).toBe(201);
  expect((await call('post', bookings, admin).send(body)).status).toBe(409);
  expect((await call('post', bookings, admin).send({ ...body, date: '2027-03-01' })).status).toBe(409);
  expect((await call('post', bookings, admin).send({ ...body, date: '2027-05-01', guestCount: 999 })).status).toBe(400);
  expect((await call('get', bookings, stranger)).status).toBe(403);
  expect((await call('get', bookings, org)).status).toBe(403);
  const one = `${bookings}/${made.body.data._id}`;
  expect((await call('patch', one, admin).send({ status: 'Cancelled' })).status).toBe(200);
  expect((await call('delete', one, admin)).status).toBe(200);
});
