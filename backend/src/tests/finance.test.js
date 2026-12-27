import { jest } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';
import { describeNotification } from '../routes/notificationRoutes.js';
import { User } from '../models/User.js';
import { Budget } from '../models/Budget.js';
import { Expense } from '../models/Expense.js';
import { Notification } from '../models/Notification.js';
import { TicketTier } from '../models/TicketTier.js';
import { Order } from '../models/Order.js';
import { Ticket } from '../models/Ticket.js';
import { signToken } from '../services/tokenService.js';

// These tests fake the database, so they run quickly without MongoDB
const user = { _id: '6b0000000000000000000001', id: '6b0000000000000000000001', role: 'organizer', isActive: true };
const base = '/api/events/665a1f2b8c9d4e0012345001';
let auth;

beforeEach(() => {
  jest.spyOn(User, 'findById').mockReturnValue({ select: async () => user });
  auth = `Bearer ${signToken(user)}`;
});
afterEach(() => jest.restoreAllMocks());

test('rejects a request with no login', async () => {
  const res = await request(app).get(`${base}/expenses`);
  expect(res.status).toBe(401);
});

test('calculates budget, spending and profit', async () => {
  jest.spyOn(Budget, 'findOne').mockResolvedValue({ amount: 100000 });
  jest.spyOn(Expense, 'find').mockResolvedValue([{ amount: 15000 }, { amount: 5000 }]);
  jest.spyOn(TicketTier, 'find').mockResolvedValue([]);
  jest.spyOn(Order, 'find').mockResolvedValue([]);
  jest.spyOn(Ticket, 'countDocuments').mockResolvedValue(0);
  const res = await request(app).get(`${base}/finance-summary`).set('Authorization', auth);
  expect(res.body.data).toMatchObject({ budget: 100000, totalExpenses: 20000, remaining: 80000, revenue: 0, profit: -20000 });
});

test('includes ticket revenue in finance summary', async () => {
  jest.spyOn(Budget, 'findOne').mockResolvedValue({ amount: 50000 });
  jest.spyOn(Expense, 'find').mockResolvedValue([{ amount: 10000 }]);
  jest.spyOn(TicketTier, 'find').mockResolvedValue([
    { _id: 't1', name: 'VIP', price: 5000, quantity: 20, sold: 2 },
    { _id: 't2', name: 'GA', price: 2000, quantity: 50, sold: 3 }
  ]);
  jest.spyOn(Order, 'find').mockResolvedValue([
    { tierId: 't1', total: 9000, status: 'confirmed' },
    { tierId: 't2', total: 6000, status: 'confirmed' }
  ]);
  jest.spyOn(Ticket, 'countDocuments').mockResolvedValue(4);
  const res = await request(app).get(`${base}/finance-summary`).set('Authorization', auth);
  expect(res.body.data).toMatchObject({ budget: 50000, totalExpenses: 10000, remaining: 40000, revenue: 15000, profit: 5000 });
});

test('rejects a negative budget', async () => {
  const res = await request(app).put(`${base}/budget`).set('Authorization', auth).send({ amount: -5 });
  expect(res.status).toBe(400);
});

test('filters expenses by category', async () => {
  const find = jest.spyOn(Expense, 'find').mockReturnValue({ sort: async () => [] });
  await request(app).get(`${base}/expenses?category=Food`).set('Authorization', auth);
  expect(find).toHaveBeenCalledWith(expect.objectContaining({ category: 'Food' }));
});

test('marks notifications as read or unread', async () => {
  const docs = [{ message: 'a', readBy: [user._id] }, { message: 'b', readBy: [] }];
  jest.spyOn(Notification, 'find').mockReturnValue({ sort: () => ({ limit: () => ({ lean: async () => docs }) }) });
  const res = await request(app).get('/api/notifications').set('Authorization', auth);
  expect(res.body.data.map((n) => n.read)).toEqual([true, false]);
});

test('labels booking and cue reminder notifications', () => {
  expect(describeNotification({ data: { performerId: 'p1' }, action: 'confirmed' }))
    .toEqual({ type: 'booking', message: 'Performer booking: confirmed' });
  expect(describeNotification({ type: 'cue-reminder', reminder: '30min', status: 'sent' }).type).toBe('cue-reminder');
});
