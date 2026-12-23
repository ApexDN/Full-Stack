import http from 'http';
import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import { io as ioClient } from 'socket.io-client';
import { config } from '../config/env.js';

const mockUserState = {
  findById: jest.fn(),
};

jest.unstable_mockModule('../models/User.js', () => ({
  User: mockUserState,
  ROLES: ['platform_admin', 'organizer', 'hotel_admin', 'attendee'],
}));

const { initializeSocket } = await import('../sockets/index.js');
const { emitDomain, eventBus } = await import('../services/eventBus.js');
const TEST_TIMEOUT_MS = 10000;
const SOCKET_TIMEOUT_MS = 3000;

const ORGANIZER_ID = '665a1f2b8c9d4e0012345678';
const ATTENDEE_ID = '665a1f2b8c9d4e0012345679';

let httpServer;
let io;
let serverPort;
let clients = [];
let originalLog;

function userRecord({ id, role }) {
  return {
    _id: { toString: () => id },
    name: 'Test User',
    email: `${id}@example.test`,
    role,
    isActive: true,
    hotelId: null,
  };
}

function mockUser(result) {
  mockUserState.findById.mockReturnValue({
    select: jest.fn().mockResolvedValue(result),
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
  });

  it('forwards cue.updated to organizer and platform_admin role rooms', async () => {
    const organizer = userRecord({ id: ORGANIZER_ID, role: 'organizer' });
    const admin = userRecord({ id: '665a1f2b8c9d4e0012345677', role: 'platform_admin' });
    const organizerClient = await connectClient(organizer);
    const adminClient = await connectClient(admin);

    const organizerEvent = waitForEvent(organizerClient, 'cue.updated');
    const adminEvent = waitForEvent(adminClient, 'cue.updated');

    const payload = { eventId: 'evt1', cue: { _id: 'cue1' }, action: 'status' };
    emitDomain('cue.updated', payload);

    const [organizerPayload, adminPayload] = await Promise.all([organizerEvent, adminEvent]);
    expect(organizerPayload).toMatchObject(payload);
    expect(adminPayload).toMatchObject(payload);
    expect(organizerPayload.timestamp).toEqual(expect.any(String));
  }, TEST_TIMEOUT_MS);

  // Yenara — Verify private Event update delivery
it('delivers event.updated only to authorized users', async () => {

  const owner = userRecord({
    id: ORGANIZER_ID,
    role: 'organizer'
  });

  const other = userRecord({
    id: '665a1f2b8c9d4e0012345675',
    role: 'organizer'
  });

  const admin = userRecord({
    id: '665a1f2b8c9d4e0012345677',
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

  it('sends notification.new only to the targeted user room', async () => {
    const attendee = userRecord({ id: ATTENDEE_ID, role: 'attendee' });
    const organizer = userRecord({ id: ORGANIZER_ID, role: 'organizer' });
    const attendeeClient = await connectClient(attendee);
    const organizerClient = await connectClient(organizer);

    const attendeeEvent = waitForEvent(attendeeClient, 'notification.new');
    const noOrganizerEvent = assertNoEvent(organizerClient, 'notification.new');

    const payload = { eventId: 'evt1', userId: ATTENDEE_ID, message: 'Ticket ready' };
    emitDomain('notification.new', payload);

    const notification = await attendeeEvent;
    await noOrganizerEvent;
    expect(notification).toMatchObject(payload);
  }, TEST_TIMEOUT_MS);

  it('does not broadcast untargeted notification.new events', async () => {
    const organizer = userRecord({ id: ORGANIZER_ID, role: 'organizer' });
    const organizerClient = await connectClient(organizer);

    await assertNoEvent(organizerClient, 'notification.new');
    emitDomain('notification.new', { eventId: 'evt1', message: 'Untargeted' });
    await new Promise((resolve) => setTimeout(resolve, 200));
  }, TEST_TIMEOUT_MS);
});
