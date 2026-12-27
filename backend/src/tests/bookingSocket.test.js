// Chamika — booking.updated is delivered only to the event's organizer and platform admins (no DB)
import http from 'http';
import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import { io as ioClient } from 'socket.io-client';
import { config } from '../config/env.js';

const mockUserState = { findById: jest.fn() };

jest.unstable_mockModule('../models/User.js', () => ({
  User: mockUserState,
  ROLES: ['platform_admin', 'member', 'hotel_admin', 'artist'],
  ARTIST_TYPES: ['Singer', 'Band', 'Dancer', 'DJ', 'Musician', 'Other']
}));

const { initializeSocket } = await import('../sockets/index.js');
const { emitDomain } = await import('../services/eventBus.js');

const OWNER_ID = '665a1f2b8c9d4e0012345678';
const OTHER_ID = '665a1f2b8c9d4e0012345675';
const ADMIN_ID = '665a1f2b8c9d4e0012345677';
const TIMEOUT = 3000;

let httpServer;
let io;
let port;
let clients = [];

const userRecord = (id, role) => ({
  _id: { toString: () => id }, name: 'Test', email: `${id}@example.test`, role, isActive: true, hotelId: null
});

function connect(user) {
  mockUserState.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });
  const token = jwt.sign({ id: user._id.toString(), role: user.role }, config.jwtSecret, { expiresIn: '1h' });
  const client = ioClient(`http://127.0.0.1:${port}`, {
    auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true, timeout: TIMEOUT
  });
  clients.push(client);
  return new Promise((resolve, reject) => {
    client.once('connect', () => resolve(client));
    client.once('connect_error', reject);
  });
}

const waitFor = (client, name) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error(`Timed out waiting for ${name}`)), TIMEOUT);
  client.once(name, (p) => { clearTimeout(t); resolve(p); });
});

const expectNone = (client, name) => new Promise((resolve, reject) => {
  const handler = () => reject(new Error(`Unexpected ${name}`));
  client.once(name, handler);
  setTimeout(() => { client.off(name, handler); resolve(); }, 250);
});

describe('booking.updated socket delivery', () => {
  beforeAll(async () => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    httpServer = http.createServer((_req, res) => res.end('test'));
    io = initializeSocket(httpServer);
    await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
    port = httpServer.address().port;
  });

  afterAll(async () => {
    clients.forEach((c) => { c.removeAllListeners(); c.disconnect(); });
    await new Promise((resolve) => io.close(resolve));
    if (httpServer.listening) await new Promise((resolve) => httpServer.close(resolve));
    console.log.mockRestore();
  });

  test('owner and admin receive it, another organizer does not', async () => {
    const owner = await connect(userRecord(OWNER_ID, 'member'));
    const other = await connect(userRecord(OTHER_ID, 'member'));
    const admin = await connect(userRecord(ADMIN_ID, 'platform_admin'));

    const ownerGot = waitFor(owner, 'booking.updated');
    const adminGot = waitFor(admin, 'booking.updated');
    const otherNone = expectNone(other, 'booking.updated');

    const payload = { eventId: 'evt1', entityId: 'bk1', organizerId: OWNER_ID, action: 'confirmed' };
    emitDomain('booking.updated', payload);

    const [ownerPayload, adminPayload] = await Promise.all([ownerGot, adminGot, otherNone]);
    expect(ownerPayload).toMatchObject(payload);
    expect(adminPayload).toMatchObject(payload);
    expect(ownerPayload.timestamp).toEqual(expect.any(String));
  });
});
