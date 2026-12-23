import request from 'supertest';
import app from '../app.js';

describe('Event route guard (no DB)', () => {
  it('does not swallow non-ObjectId event paths into Dulan mounts', async () => {
    const res = await request(app).get('/api/events/calendar/cues');
    expect(res.status).not.toBe(401);
    expect([404, 200]).toContain(res.status);
  });

  //it('does not apply cue auth guard to /events/calendar', async () => {
    //const res = await request(app).get('/api/events/calendar');
    //expect(res.status).not.toBe(401);
  //});
});
// Yenara — Calendar authentication test
it('requires authentication for the organizer calendar', async () => {
  const res = await request(app)
    .get('/api/events/calendar');

  expect(res.status).toBe(401);
  expect(res.body.message).toBe('Not authenticated');
});