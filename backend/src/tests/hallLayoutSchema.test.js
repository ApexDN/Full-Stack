import mongoose from 'mongoose';
import { HallLayout } from '../models/HallLayout.js';
import { Layout } from '../models/Layout.js';

const item = (overrides = {}) => ({
  id: 'table-1',
  type: 'round-table',
  x: 10,
  y: 20,
  w: 100,
  h: 100,
  rotation: 0,
  label: 'Table 1',
  color: '#7d39eb',
  ...overrides,
});

describe('HallLayout + Layout models (no DB)', () => {
  test('HallLayout defaults to 1200x800 with one layout per hall', async () => {
    const layout = new HallLayout({
      hotelId: new mongoose.Types.ObjectId(),
      hallId: new mongoose.Types.ObjectId(),
      items: [item()],
    });
    await expect(layout.validate()).resolves.toBeUndefined();
    expect(layout.canvasWidth).toBe(1200);
    expect(layout.canvasHeight).toBe(800);
    expect(layout.items).toHaveLength(1);
    expect(HallLayout.schema.indexes().some(([keys, opts]) => opts.unique && keys.hotelId === 1 && keys.hallId === 1)).toBe(true);
  });

  test('HallLayout rejects missing hall reference or invalid canvas size', async () => {
    const missingHall = new HallLayout({ hotelId: new mongoose.Types.ObjectId() });
    await expect(missingHall.validate()).rejects.toThrow();
    const invalid = new HallLayout({
      hotelId: new mongoose.Types.ObjectId(),
      hallId: new mongoose.Types.ObjectId(),
      canvasWidth: -1,
    });
    await expect(invalid.validate()).rejects.toThrow();
  });

  test('Event Layout keeps venue/hall references independent of the hall base', async () => {
    const layout = new Layout({
      eventId: new mongoose.Types.ObjectId(),
      venueId: new mongoose.Types.ObjectId(),
      hallId: new mongoose.Types.ObjectId(),
      canvasWidth: 1400,
      canvasHeight: 900,
      items: [item()],
    });
    await expect(layout.validate()).resolves.toBeUndefined();
    expect(layout.status).toBe('draft');
    expect(layout.canvasWidth).toBe(1400);
    expect(layout.canvasHeight).toBe(900);
    expect(layout.hallId).toBeDefined();
  });
});
