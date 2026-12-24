import mongoose from 'mongoose';
import { Layout } from '../models/Layout.js';

const item = (overrides = {}) => ({
  id: 'table-1',
  type: 'table',
  x: 10,
  y: 20,
  w: 4,
  h: 2,
  rotation: 0,
  label: 'Table 1',
  color: '#ffffff',
  ...overrides,
});

describe('Layout model (no DB)', () => {
  test('accepts a valid event layout with items and defaults to draft', async () => {
    const layout = new Layout({
      eventId: new mongoose.Types.ObjectId(),
      venueId: new mongoose.Types.ObjectId(),
      name: 'Main Hall',
      items: [item(), item({ id: 'stage-1', type: 'stage', rotation: 90 })],
    });

    await expect(layout.validate()).resolves.toBeUndefined();
    expect(layout.status).toBe('draft');
    expect(layout.sentAt).toBeNull();
    expect(layout.items).toHaveLength(2);
    expect(layout.items[0].id).toBe('table-1');
  });

  test('rejects items missing required geometry', async () => {
    const layout = new Layout({
      eventId: new mongoose.Types.ObjectId(),
      items: [item({ w: undefined })],
    });

    await expect(layout.validate()).rejects.toThrow();
  });

  test('rejects unknown status values', async () => {
    const layout = new Layout({
      eventId: new mongoose.Types.ObjectId(),
      status: 'archived',
    });

    await expect(layout.validate()).rejects.toThrow();
  });
});
