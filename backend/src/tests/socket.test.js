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

const TEST_TIMEOUT_MS = 10000;
const SOCKET_TIMEOUT_MS = 3000;

const ORGANIZER_ID = '665a1f2b8c9d4e0012345678';
const ATTENDEE_ID = '665a1f2b8c9d4e0012345679';
const OTHER_ID = '665a1f2b8c9d4e0012349999';

let httpServer;
let io;
let serverPort;
let clients = [];
let originalLog;

function userRecord({ id, role, isActive = true }) {
  return {
    _id: { toString: () => id },
    name: 'Test User',
    email: `${id}@example.test`,
    role,
    isActive,
    hotelId: null,
  };
}

function mockUser(result) {
  mockUserState.findById.mockReturnValue({
    select: jest.fn().mockResolvedValue(result),
  });
}

function signTestToken(payload, options = {}) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '1h', ...options });
}

function createClient(token, extraAuth = {}) {
  const client = ioClient(`http://127.0.0.1:${serverPort}`, {
    auth: token === undefined ? extraAuth : { token, ...extraAuth },
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
    timeout: SOCKET_TIMEOUT_MS,
  });
  clients.push(client);
  return client;
}

function waitForConnect(client) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for socket connect')), SOCKET_TIMEOUT_MS);
    client.once('connect', () => {
      clearTimeout(timer);
      resolve();
    });
    client.once('connect_error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

function waitForConnectError(client) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for socket connect_error')), SOCKET_TIMEOUT_MS);
    client.once('connect_error', (error) => {
      clearTimeout(timer);
      resolve(error);
    });
    client.once('connect', () => {
      clearTimeout(timer);
      reject(new Error('Socket connected unexpectedly'));
    });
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

function roomNames() {
  return new Set(io.sockets.adapter.rooms.keys());
}

describe('Socket.IO integration (no DB)', () => {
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

  it('valid JWT successfully connects', async () => {
    mockUser(userRecord({ id: ORGANIZER_ID, role: 'organizer' }));
    const client = createClient(signTestToken({ id: ORGANIZER_ID, role: 'organizer' }));
    await expect(waitForConnect(client)).resolves.toBeUndefined();
    expect(client.connected).toBe(true);
  }, TEST_TIMEOUT_MS);

  it('missing token is rejected', async () => {
    const client = createClient(undefined);
    await expect(waitForConnectError(client)).resolves.toMatchObject({
      message: 'Authentication required',
    });
    expect(mockUserState.findById).not.toHaveBeenCalled();
  }, TEST_TIMEOUT_MS);

  it('invalid token is rejected', async () => {
    const client = createClient('not-a-valid-token');
    await expect(waitForConnectError(client)).resolves.toMatchObject({
      message: 'Invalid or expired token',
    });
    expect(mockUserState.findById).not.toHaveBeenCalled();
  }, TEST_TIMEOUT_MS);

  it('expired token is rejected', async () => {
    const expiredToken = jwt.sign({ id: ORGANIZER_ID, role: 'organizer' }, config.jwtSecret, {
      expiresIn: -1,
    });
    const client = createClient(expiredToken);
    await expect(waitForConnectError(client)).resolves.toMatchObject({
      message: 'Invalid or expired token',
    });
  }, TEST_TIMEOUT_MS);

  it('nonexistent user is rejected', async () => {
    mockUser(null);
    const client = createClient(signTestToken({ id: ORGANIZER_ID, role: 'organizer' }));
    await expect(waitForConnectError(client)).resolves.toMatchObject({
      message: 'User not found or inactive',
    });
  }, TEST_TIMEOUT_MS);

  it('inactive user is rejected', async () => {
    mockUser(userRecord({ id: ORGANIZER_ID, role: 'organizer', isActive: false }));
    const client = createClient(signTestToken({ id: ORGANIZER_ID, role: 'organizer' }));
    await expect(waitForConnectError(client)).resolves.toMatchObject({
      message: 'User not found or inactive',
    });
  }, TEST_TIMEOUT_MS);

  it('authenticated organizer joins user:<userId> and role:organizer', async () => {
    mockUser(userRecord({ id: ORGANIZER_ID, role: 'organizer' }));
    const client = createClient(signTestToken({ id: ORGANIZER_ID, role: 'organizer' }));
    await waitForConnect(client);

    const rooms = roomNames();
    expect(rooms.has(`user:${ORGANIZER_ID}`)).toBe(true);
    expect(rooms.has('role:organizer')).toBe(true);
    expect(rooms.has(`user:${OTHER_ID}`)).toBe(false);
    expect(rooms.has('role:attendee')).toBe(false);
  }, TEST_TIMEOUT_MS);

  it('authenticated attendee joins user:<userId> and role:attendee', async () => {
    mockUser(userRecord({ id: ATTENDEE_ID, role: 'attendee' }));
    const client = createClient(signTestToken({ id: ATTENDEE_ID, role: 'attendee' }));
    await waitForConnect(client);

    const rooms = roomNames();
    expect(rooms.has(`user:${ATTENDEE_ID}`)).toBe(true);
    expect(rooms.has('role:attendee')).toBe(true);
    expect(rooms.has(`user:${OTHER_ID}`)).toBe(false);
    expect(rooms.has('role:organizer')).toBe(false);
  }, TEST_TIMEOUT_MS);

  it('ignores client-supplied user id and role when assigning rooms', async () => {
    mockUser(userRecord({ id: ORGANIZER_ID, role: 'organizer' }));
    const client = createClient(signTestToken({ id: ORGANIZER_ID, role: 'organizer' }), {
      userId: OTHER_ID,
      role: 'attendee',
    });
    await waitForConnect(client);

    const rooms = roomNames();
    expect(rooms.has(`user:${ORGANIZER_ID}`)).toBe(true);
    expect(rooms.has('role:organizer')).toBe(true);
    expect(rooms.has(`user:${OTHER_ID}`)).toBe(false);
    expect(rooms.has('role:attendee')).toBe(false);
  }, TEST_TIMEOUT_MS);
});
