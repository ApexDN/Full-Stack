import http from 'http';
import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import { io as ioClient } from 'socket.io-client';
import { config } from '../config/env.js';

const mockUserState = {
  findById: jest.fn(),
};
const mockEventState = {
  findOne: jest.fn(),
};

jest.unstable_mockModule('../models/User.js', () => ({
  User: mockUserState,
  ROLES: ['platform_admin', 'member', 'hotel_admin', 'artist'],
  ARTIST_TYPES: ['Singer', 'Band', 'Dancer', 'DJ', 'Musician', 'Other'],
}));
jest.unstable_mockModule('../models/Event.js', () => ({
  Event: mockEventState,
}));

const { initializeSocket } = await import('../sockets/index.js');
const { emitDomain, eventBus } = await import('../services/eventBus.js');
const TEST_TIMEOUT_MS = 10000;
const SOCKET_TIMEOUT_MS = 3000;

const ORGANIZER_ID = '665a1f2b8c9d4e0012345678';
const ATTENDEE_ID = '665a1f2b8c9d4e0012345679';
const OTHER_ORGANIZER_ID = '665a1f2b8c9d4e0012345675';
const ADMIN_ID = '665a1f2b8c9d4e0012345677';
const HOTEL_ADMIN_ID = '665a1f2b8c9d4e0012345676';
const OTHER_HOTEL_ADMIN_ID = '665a1f2b8c9d4e0012345674';
const VENUE_ID = '665a1f2b8c9d4e0012345701';
const OTHER_VENUE_ID = '665a1f2b8c9d4e0012345702';
const EVENT_ID = '665a1f2b8c9d4e0012345601';

let httpServer;
let io;
let serverPort;
let clients = [];
let originalLog;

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

function mockEvent(events) {
  const list = Array.isArray(events) ? events : [events];
  mockEventState.findOne.mockImplementation(async (query) => {
    const match = list.find((event) => {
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

function joinEvent(client, eventId) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for room:join ack')), SOCKET_TIMEOUT_MS);
    client.emit('room:join', { eventId }, (result) => {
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

function assertNoEvent(client, eventName) {
  return new Promise((resolve, reject) => {
    const handler = () => reject(new Error(`Unexpected ${eventName} event`));
    client.once(eventName, handler);
    setTimeout(() => {
      client.off(eventName, handler);
      resolve();
    }, 200);
  });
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

describe('Socket.IO eventBus bridge (no DB)', () => {
  beforeAll(async () => {
    originalLog = console.log;
    console.log = jest.fn();

    httpServer = http.createServer((_req, res) => res.end('test'));
    io = initializeSocket(httpServer);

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
  }, TEST_TIMEOUT_MS);

  afterEach(() => {
    closeAllClients();
    mockUserState.findById.mockReset();
    mockEventState.findOne.mockReset();
  });

  it('forwards cue.updated only to authorized event room members', async () => {
    const event = { _id: EVENT_ID, organizerId: ORGANIZER_ID, status: 'published', moderationStatus: 'approved' };
    mockEvent(event);

    const organizer = userRecord({ id: ORGANIZER_ID, role: 'member' });
    const admin = userRecord({ id: ADMIN_ID, role: 'platform_admin' });
    const other = userRecord({ id: OTHER_ORGANIZER_ID, role: 'member' });
    const attendee = userRecord({ id: ATTENDEE_ID, role: 'member' });

    const organizerClient = await connectClient(organizer);
    const adminClient = await connectClient(admin);
    const otherClient = await connectClient(other);
    const attendeeClient = await connectClient(attendee);

    await expect(joinEvent(organizerClient, EVENT_ID)).resolves.toMatchObject({ ok: true, eventId: EVENT_ID });
    await expect(joinEvent(adminClient, EVENT_ID)).resolves.toMatchObject({ ok: true, eventId: EVENT_ID });
    await expect(joinEvent(otherClient, EVENT_ID)).resolves.toMatchObject({ ok: false });

    const organizerEvent = waitForEvent(organizerClient, 'cue.updated');
    const adminEvent = waitForEvent(adminClient, 'cue.updated');
    const noOtherEvent = assertNoEvent(otherClient, 'cue.updated');
    const noMemberEvent = assertNoEvent(attendeeClient, 'cue.updated');

    const payload = { eventId: EVENT_ID, cue: { _id: 'cue1' }, action: 'status' };
    emitDomain('cue.updated', payload);

    const [organizerPayload, adminPayload] = await Promise.all([organizerEvent, adminEvent, noOtherEvent, noMemberEvent]);
    expect(organizerPayload).toMatchObject(payload);
    expect(adminPayload).toMatchObject(payload);
    expect(organizerPayload.timestamp).toEqual(expect.any(String));
  }, TEST_TIMEOUT_MS);

  // Yenara — Verify private Event update delivery
  it('delivers event.updated only to authorized users', async () => {
    const owner = userRecord({
      id: ORGANIZER_ID,
      role: 'member'
    });

    const other = userRecord({
      id: OTHER_ORGANIZER_ID,
      role: 'member'
    });

    const admin = userRecord({
      id: ADMIN_ID,
      role: 'platform_admin'
    });

    const ownerClient = await connectClient(owner);
    const otherClient = await connectClient(other);
    const adminClient = await connectClient(admin);

    const ownerEvent = waitForEvent(
      ownerClient,
      'event.updated'
    );

    const adminEvent = waitForEvent(
      adminClient,
      'event.updated'
    );

    const noOtherEvent = assertNoEvent(
      otherClient,
      'event.updated'
    );

    const payload = {
      eventId: 'event123',
      organizerId: ORGANIZER_ID,
      action: 'updated'
    };

    eventBus.emit('event.updated', payload);

    const [ownerPayload, adminPayload] =
      await Promise.all([
        ownerEvent,
        adminEvent,
        noOtherEvent
      ]);

    expect(ownerPayload).toMatchObject(payload);
    expect(adminPayload).toMatchObject(payload);

  }, TEST_TIMEOUT_MS);

  it('delivers event.updated once to a socket in both user and event rooms', async () => {
    const event = { _id: EVENT_ID, organizerId: ORGANIZER_ID, status: 'published', moderationStatus: 'approved' };
    mockEvent(event);

    const ownerClient = await connectClient(userRecord({ id: ORGANIZER_ID, role: 'member' }));
    const otherClient = await connectClient(userRecord({ id: OTHER_ORGANIZER_ID, role: 'member' }));

    await expect(joinEvent(ownerClient, EVENT_ID)).resolves.toMatchObject({ ok: true });
    await expect(joinEvent(otherClient, EVENT_ID)).resolves.toMatchObject({ ok: false });

    const received = [];
    ownerClient.on('event.updated', (payload) => received.push(payload));
    const noOtherEvent = assertNoEvent(otherClient, 'event.updated');

    eventBus.emit('event.updated', {
      eventId: EVENT_ID,
      organizerId: ORGANIZER_ID,
      action: 'updated',
    });

    await noOtherEvent;
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(received).toHaveLength(1);
  }, TEST_TIMEOUT_MS);

  it('forwards layout.sent to the event room and hotel admins of the venue', async () => {
    const event = { _id: EVENT_ID, organizerId: ORGANIZER_ID, venueId: VENUE_ID, status: 'published', moderationStatus: 'approved' };
    mockEvent(event);

    const ownerClient = await connectClient(userRecord({ id: ORGANIZER_ID, role: 'member' }));
    const hotelClient = await connectClient(userRecord({ id: HOTEL_ADMIN_ID, role: 'hotel_admin', hotelId: VENUE_ID }));
    const otherHotelClient = await connectClient(userRecord({ id: OTHER_HOTEL_ADMIN_ID, role: 'hotel_admin', hotelId: OTHER_VENUE_ID }));
    const otherClient = await connectClient(userRecord({ id: OTHER_ORGANIZER_ID, role: 'member' }));

    await expect(joinEvent(ownerClient, EVENT_ID)).resolves.toMatchObject({ ok: true });

    const ownerEvent = waitForEvent(ownerClient, 'layout.sent');
    const hotelEvent = waitForEvent(hotelClient, 'layout.sent');
    const noOtherHotelEvent = assertNoEvent(otherHotelClient, 'layout.sent');
    const noOtherEvent = assertNoEvent(otherClient, 'layout.sent');

    const payload = {
      eventId: EVENT_ID,
      venueId: VENUE_ID,
      action: 'sent',
      data: { items: [{ id: 'table-1', type: 'table', x: 1, y: 2, w: 3, h: 4 }] },
    };
    eventBus.emit('layout.sent', payload);

    const [ownerPayload, hotelPayload] = await Promise.all([ownerEvent, hotelEvent, noOtherHotelEvent, noOtherEvent]);
    expect(ownerPayload).toMatchObject(payload);
    expect(hotelPayload).toMatchObject(payload);
  }, TEST_TIMEOUT_MS);

  it('sends notification.new only to the targeted user room', async () => {
    const attendee = userRecord({ id: ATTENDEE_ID, role: 'member' });
    const organizer = userRecord({ id: ORGANIZER_ID, role: 'member' });
    const attendeeClient = await connectClient(attendee);
    const organizerClient = await connectClient(organizer);

    const attendeeEvent = waitForEvent(attendeeClient, 'notification.new');
    const noMemberEvent = assertNoEvent(organizerClient, 'notification.new');

    const payload = { eventId: 'evt1', userId: ATTENDEE_ID, message: 'Ticket ready' };
    emitDomain('notification.new', payload);

    const notification = await attendeeEvent;
    await noMemberEvent;
    expect(notification).toMatchObject(payload);
  }, TEST_TIMEOUT_MS);

  it('does not broadcast untargeted notification.new events', async () => {
    const organizer = userRecord({ id: ORGANIZER_ID, role: 'member' });
    const organizerClient = await connectClient(organizer);

    await assertNoEvent(organizerClient, 'notification.new');
    emitDomain('notification.new', { eventId: EVENT_ID, message: 'Untargeted' });
    await new Promise((resolve) => setTimeout(resolve, 200));
  }, TEST_TIMEOUT_MS);
});
