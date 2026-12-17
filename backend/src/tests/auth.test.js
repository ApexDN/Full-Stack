import request from 'supertest';
import app from '../app.js';
import { connectDB } from '../config/db.js';

beforeAll(async () => { await connectDB(); });
afterAll(async () => { const mongoose = (await import('mongoose')).default; await mongoose.disconnect(); });

describe('Auth foundation', () => {
  const email = `test_${Date.now()}@example.com`;
  let token;

  it('registers a user', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Test', email, password: 'secret123', role: 'organizer' });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.password).toBeUndefined();
    token = res.body.data.token;
  });

  it('logs in with correct password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password: 'secret123' });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeDefined();
  });

  it('rejects wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email, password: 'wrong' });
    expect(res.status).toBe(401);
  });

  it('protects /me route', async () => {
    const noToken = await request(app).get('/api/auth/me');
    expect(noToken.status).toBe(401);
    const withToken = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(withToken.status).toBe(200);
    expect(withToken.body.data.email).toBe(email);
  });
});
