import { jest } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';
import { User } from '../models/User.js';

afterEach(() => jest.restoreAllMocks());

describe('Password reset (no DB connection)', () => {
  test('forgot-password requires email', async () => {
    const res = await request(app).post('/api/auth/forgot-password').send({});
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('forgot-password returns generic response for unknown email', async () => {
    jest.spyOn(User, 'findOne').mockReturnValue({ select: async () => null });
    const res = await request(app).post('/api/auth/forgot-password').send({ email: 'nobody@example.com' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toMatch(/reset link/i);
  });

  test('forgot-password sends reset link for known user', async () => {
    const save = jest.fn().mockResolvedValue(true);
    jest.spyOn(User, 'findOne').mockReturnValue({ select: async () => ({ _id: 'u1', email: 'a@b.com', isActive: true, save }) });
    const res = await request(app).post('/api/auth/forgot-password').send({ email: 'a@b.com' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(save).toHaveBeenCalled();
  });

  test('reset-password requires fields', async () => {
    const res = await request(app).post('/api/auth/reset-password').send({ email: 'a@b.com' });
    expect(res.status).toBe(400);
  });

  test('reset-password rejects invalid or expired token', async () => {
    jest.spyOn(User, 'findOne').mockReturnValue({ select: async () => null });
    const res = await request(app).post('/api/auth/reset-password').send({ email: 'a@b.com', token: 'bad', password: 'NewPass123' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/invalid|expired/i);
  });

  test('reset-password updates password for valid token', async () => {
    const save = jest.fn().mockResolvedValue(true);
    const user = { _id: 'u1', email: 'a@b.com', password: 'oldhash', resetPasswordTokenHash: 'h', resetPasswordExpires: new Date(Date.now() + 60000), save };
    jest.spyOn(User, 'findOne').mockReturnValue({ select: async () => user });
    const res = await request(app).post('/api/auth/reset-password').send({ email: 'a@b.com', token: 'rawtoken', password: 'NewPass123' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(user.password).toBe('NewPass123');
    expect(user.resetPasswordTokenHash).toBe(null);
    expect(save).toHaveBeenCalled();
  });
});
