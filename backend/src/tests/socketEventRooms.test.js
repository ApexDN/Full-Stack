import http from 'http';
import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import { io as ioClient } from 'socket.io-client';
import { config } from '../config/env.js';
import { setIO, emitToEvent } from '../services/socketService.js';

const mockUserState = { findById: jest.fn() };
const mockEventState = { findOne: jest.fn() };

jest.unstable_mockModule('../models/User.js', () => ({
  User: mockUserState,
  ROLES: ['platform_admin', 'member', 'hotel_admin', 'artist'],
  ARTIST_TYPES: ['Singer', 'Band', 'Dancer', 'DJ', 'Musician', 'Other'],
}));
jest.unstable_mockModule('../models/Event.js', () => ({
  Event: mockEventState,
}));

const { initializeSocket } = await import('../sockets/index.js');

const TEST_TIMEOUT_MS = 10000;
const SOCKET_TIMEOUT_MS = 3000;

const ORGANIZER_ID = '665a1f2b8c9d4e0012345678';
const OTHER_ORGANIZER_ID = '665a1f2b8c9d4e0012345675';
const ADMIN_ID = '665a1f2b8c9d4e0012345677';
const HOTEL_ADMIN_ID = '665a1f2b8c9d4e0012345676';
const ATTENDEE_ID = '665a1f2b8c9d4e0012345679';
const HOTEL_ID = '665a1f2b8c9d4e0012345701';

const EVENT_ID = '665a1f2b8c9d4e0012345601';
const DRAFT_EVENT_ID = '665a1f2b8c9d4e0012345602';
const SUSPENDED_EVENT_ID = '665a1f2b8c9d4e0012345603';
const MISSING_EVENT_ID = '665a1f2b8c9d4e0012345699';

const EVENTS = [
  {
    _id: { toString: () => EVENT_ID },
    organizerId: ORGANIZER_ID,
    venueId: HOTEL_ID,
    status: 'published',
    moderationStatus: 'approved',
  },
  {
    _id: { toString: () => DRAFT_EVENT_ID },
    organizerId: ORGANIZER_ID,
    venueId: HOTEL_ID,
    status: 'draft',
    moderationStatus: 'pending',
  },
  {
    _id: { toString: () => SUSPENDED_EVENT_ID },
    organizerId: ORGANIZER_ID,
    venueId: HOTEL_ID,
    status: 'published',
    moderationStatus: 'suspended',
  },
];

let httpServer;
let io;
let serverPort;
let clients = [];
let originalLog;
let originalError;

function userRecord({ id, role, hotelId = null }) {
  return {
    _id: { toString: () => id },
    name: 'Test User',
    email: `${id}@example.test`,
    role,
    isActive: true,
    hotelId,
  };
}

function mockUser(result) {
  mockUserState.findById.mockReturnValue({
    select: jest.fn().mockResolvedValue(result),
  });
}

function mockEvents() {
  mockEventState.findOne.mockImplementation(async (query) => {
    const match = EVENTS.find((event) => {
      if (query._id && String(event._id) !== String(query._id)) return false;
      if (query.organizerId && String(event.organizerId) !== String(query.organizerId)) return false;
      if (query.venueId && String(event.venueId) !== String(query.venueId)) return false;
      if (query.status && event.status !== query.status) return false;
      if (query.moderationStatus?.$nin?.includes(event.moderationStatus)) return false;
      return true;
    });
    return match || null;
  });
}

function tokenFor(user) {
  return jwt.sign({ id: user._id.toString(), role: user.role }, config.jwtSecret, {
    expiresIn: '1h',
  });
}

function connectClient(user) {
  mockUser(user);
  const client = ioClient(`http://127.0.0.1:${serverPort}`, {
    auth: { token: tokenFor(user) },
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
    timeout: SOCKET_TIMEOUT_MS,
  });
  clients.push(client);

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for socket connect')), SOCKET_TIMEOUT_MS);
    client.once('connect', () => {
      clearTimeout(timer);
      resolve(client);
    });
    client.once('connect_error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

function emitWithAck(client, eventName, payload) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${eventName} ack`)), SOCKET_TIMEOUT_MS);
    client.emit(eventName, payload, (result) => {
      clearTimeout(timer);
      resolve(result);
    });
  });
}

function waitForEvent(client, eventName) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${eventName}`)), SOCKET_TIMEOUT_MS);
    client.once(eventName, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

function roomMembers(room) {
  return io.sockets.adapter.rooms.get(room) || new Set();
}

function closeAllClients() {
  const activeClients = clients;
  clients = [];
  activeClients.forEach((client) => {
    client.removeAllListeners();
    client.disconnect();
    client.io.engine.close();
  });
}

describe('Socket.IO authorized event rooms (no DB)', () => {
  beforeAll(async () => {
    originalLog = console.log;
    originalError = console.error;
    console.log = jest.fn();
    console.error = jest.fn();
    mockEvents();

    httpServer = http.createServer((_req, res) => res.end('test'));
    io = initializeSocket(httpServer);
    setIO(io);

    await new Promise((resolve, reject) => {
      httpServer.once('error', reject);
      httpServer.listen(0, '127.0.0.1', resolve);
    });
    serverPort = httpServer.address().port;
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    closeAllClients();

    if (io) {
      await new Promise((resolve) => io.close(resolve));
    }
    if (httpServer?.listening) {
      await new Promise((resolve, reject) => {
        httpServer.close((error) => (error ? reject(error) : resolve()));
      });
    }

    console.log = originalLog;
    console.error = originalError;
  }, TEST_TIMEOUT_MS);

  afterEach(() => {
    closeAllClients();
    mockUserState.findById.mockReset();
    mockEventState.findOne.mockReset();
    mockEvents();
  });

  it('lets the event organizer join their own event room', async () => {
    const client = await connectClient(userRecord({ id: ORGANIZER_ID, role: 'member' }));

    const result = await emitWithAck(client, 'room:join', { eventId: EVENT_ID });

    expect(result).toEqual({ ok: true, eventId: EVENT_ID });
    expect(roomMembers(`event:${EVENT_ID}`)?.has(client.id)).toBe(true);
  }, TEST_TIMEOUT_MS);

  it('denies another organizer and keeps them out of the event room', async () => {
    const owner = await connectClient(userRecord({ id: ORGANIZER_ID, role: 'member' }));
    const other = await connectClient(userRecord({ id: OTHER_ORGANIZER_ID, role: 'member' }));

    await expect(emitWithAck(owner, 'room:join', { eventId: EVENT_ID })).resolves.toMatchObject({ ok: true });
    await expect(emitWithAck(other, 'room:join', { eventId: EVENT_ID })).resolves.toEqual({
      ok: false,
      error: 'Event not found or inaccessible',
    });

    const members = roomMembers(`event:${EVENT_ID}`);
    expect(members?.has(owner.id)).toBe(true);
    expect(members?.has(other.id)).toBe(false);
  }, TEST_TIMEOUT_MS);

  it('lets platform_admin join any event room', async () => {
    const client = await connectClient(userRecord({ id: ADMIN_ID, role: 'platform_admin' }));

    await expect(emitWithAck(client, 'room:join', { eventId: EVENT_ID })).resolves.toMatchObject({ ok: true });
    await expect(emitWithAck(client, 'room:join', { eventId: DRAFT_EVENT_ID })).resolves.toMatchObject({ ok: true });
    expect(roomMembers(`event:${DRAFT_EVENT_ID}`)?.has(client.id)).toBe(true);
  }, TEST_TIMEOUT_MS);

  it('restricts hotel_admin to published, non-blocked events at their hotel', async () => {
    const client = await connectClient(
      userRecord({ id: HOTEL_ADMIN_ID, role: 'hotel_admin', hotelId: HOTEL_ID }),
    );

    await expect(emitWithAck(client, 'room:join', { eventId: EVENT_ID })).resolves.toMatchObject({ ok: true });
    await expect(emitWithAck(client, 'room:join', { eventId: DRAFT_EVENT_ID })).resolves.toMatchObject({ ok: false });
    await expect(emitWithAck(client, 'room:join', { eventId: SUSPENDED_EVENT_ID })).resolves.toMatchObject({ ok: false });
    expect(roomMembers(`event:${EVENT_ID}`)?.has(client.id)).toBe(true);
    expect(roomMembers(`event:${DRAFT_EVENT_ID}`)?.has(client.id)).toBe(false);
    expect(roomMembers(`event:${SUSPENDED_EVENT_ID}`)?.has(client.id)).toBe(false);
  }, TEST_TIMEOUT_MS);

  it('denies hotel_admin without a hotelId and attendees', async () => {
    const hotelAdmin = await connectClient(userRecord({ id: HOTEL_ADMIN_ID, role: 'hotel_admin' }));
    const attendee = await connectClient(userRecord({ id: ATTENDEE_ID, role: 'member' }));

    await expect(emitWithAck(hotelAdmin, 'room:join', { eventId: EVENT_ID })).resolves.toMatchObject({ ok: false });
    await expect(emitWithAck(attendee, 'room:join', { eventId: EVENT_ID })).resolves.toMatchObject({ ok: false });
    expect(roomMembers(`event:${EVENT_ID}`).size).toBe(0);
  }, TEST_TIMEOUT_MS);

  it('rejects invalid event IDs and raw room names without querying Event', async () => {
    const client = await connectClient(userRecord({ id: ORGANIZER_ID, role: 'member' }));

    for (const payload of [
      { eventId: 'not-an-object-id' },
      { room: `user:${OTHER_ORGANIZER_ID}` },
      { room: 'role:platform_admin' },
      { eventId: `event:${EVENT_ID}` },
      { eventId: 123 },
      {},
    ]) {
      await expect(emitWithAck(client, 'room:join', payload)).resolves.toEqual({
        ok: false,
        error: 'Invalid event ID',
      });
    }

    expect(mockEventState.findOne).not.toHaveBeenCalled();
    expect(roomMembers(`user:${OTHER_ORGANIZER_ID}`)?.has(client.id)).toBe(false);
    expect(roomMembers('role:platform_admin')?.has(client.id)).toBe(false);
  }, TEST_TIMEOUT_MS);

  it('rejects nonexistent events', async () => {
    const client = await connectClient(userRecord({ id: ADMIN_ID, role: 'platform_admin' }));

    await expect(emitWithAck(client, 'room:join', { eventId: MISSING_EVENT_ID })).resolves.toEqual({
      ok: false,
      error: 'Event not found or inaccessible',
    });
    expect(roomMembers(`event:${MISSING_EVENT_ID}`).size).toBe(0);
  }, TEST_TIMEOUT_MS);

  it('ignores client-supplied user/role fields when authorizing an event room', async () => {
    const client = await connectClient(userRecord({ id: ORGANIZER_ID, role: 'member' }));

    await expect(
      emitWithAck(client, 'room:join', {
        eventId: EVENT_ID,
        userId: OTHER_ORGANIZER_ID,
        role: 'platform_admin',
        room: `user:${ATTENDEE_ID}`,
      }),
    ).resolves.toEqual({ ok: true, eventId: EVENT_ID });

    expect(roomMembers(`event:${EVENT_ID}`)?.has(client.id)).toBe(true);
    expect(roomMembers(`user:${OTHER_ORGANIZER_ID}`)?.has(client.id)).toBe(false);
    expect(roomMembers(`user:${ATTENDEE_ID}`)?.has(client.id)).toBe(false);
  }, TEST_TIMEOUT_MS);

  it('leaves only the authorized event room while keeping user/role rooms', async () => {
    const client = await connectClient(userRecord({ id: ORGANIZER_ID, role: 'member' }));
    await expect(emitWithAck(client, 'room:join', { eventId: EVENT_ID })).resolves.toMatchObject({ ok: true });

    const received = [];
    client.on('cue.updated', (payload) => received.push(payload));

    await expect(emitWithAck(client, 'room:leave', { eventId: EVENT_ID })).resolves.toEqual({
      ok: true,
      eventId: EVENT_ID,
    });

    expect(roomMembers(`event:${EVENT_ID}`)?.has(client.id)).toBe(false);
    expect(roomMembers(`user:${ORGANIZER_ID}`)?.has(client.id)).toBe(true);
    expect(roomMembers('role:member')?.has(client.id)).toBe(true);

    emitToEvent(EVENT_ID, 'cue.updated', { eventId: EVENT_ID, action: 'created' });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(received).toHaveLength(0);

    await expect(emitWithAck(client, 'room:leave', { eventId: EVENT_ID })).resolves.toEqual({
      ok: false,
      error: 'Not a member of this event room',
    });
    await expect(emitWithAck(client, 'room:leave', { room: `user:${ORGANIZER_ID}` })).resolves.toEqual({
      ok: false,
      error: 'Invalid event ID',
    });
  }, TEST_TIMEOUT_MS);

  it('delivers event-scoped payloads only to current event room members', async () => {
    const owner = await connectClient(userRecord({ id: ORGANIZER_ID, role: 'member' }));
    const other = await connectClient(userRecord({ id: OTHER_ORGANIZER_ID, role: 'member' }));

    await expect(emitWithAck(owner, 'room:join', { eventId: EVENT_ID })).resolves.toMatchObject({ ok: true });

    const ownerEvent = waitForEvent(owner, 'cue.updated');
    emitToEvent(EVENT_ID, 'cue.updated', { eventId: EVENT_ID, action: 'created', cue: { _id: 'cue1' } });

    await expect(ownerEvent).resolves.toMatchObject({ eventId: EVENT_ID, action: 'created' });
    expect(roomMembers(`event:${EVENT_ID}`)?.has(other.id)).toBe(false);
  }, TEST_TIMEOUT_MS);

  it('handles Event lookup errors without joining the room', async () => {
    mockEventState.findOne.mockRejectedValueOnce(new Error('DB unavailable'));
    const client = await connectClient(userRecord({ id: ORGANIZER_ID, role: 'member' }));

    await expect(emitWithAck(client, 'room:join', { eventId: EVENT_ID })).resolves.toEqual({
      ok: false,
      error: 'Unable to join event room',
    });
    expect(roomMembers(`event:${EVENT_ID}`).size).toBe(0);
  }, TEST_TIMEOUT_MS);
});
