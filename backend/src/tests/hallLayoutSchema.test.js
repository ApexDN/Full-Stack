import mongoose from 'mongoose';
import { HallLayout } from '../models/HallLayout.js';
import { Layout } from '../models/Layout.js';

const wall = (overrides = {}) => ({
  id: 'wall-1',
  x1: 0,
  y1: 0,
  x2: 10,
  y2: 0,
  lengthMeters: 10,
  ...overrides,
});

const item = () => ({
  id: 'table-1',
  type: 'round-table',
  x: 10,
  y: 20,
  w: 100,
  h: 100,
  rotation: 0,
  label: 'Table 1',
  color: '#7d39eb',
});

describe('HallLayout + Layout models (no DB)', () => {
  test('HallLayout stores a measured wall plan with one layout per hall', async () => {
    const layout = new HallLayout({
      hotelId: new mongoose.Types.ObjectId(),
      hallId: new mongoose.Types.ObjectId(),
      widthMeters: 20,
      heightMeters: 10,
      walls: [wall()],
    });
    await expect(layout.validate()).resolves.toBeUndefined();
    expect(layout.widthMeters).toBe(20);
    expect(layout.heightMeters).toBe(10);
    expect(layout.walls).toHaveLength(1);
    expect(HallLayout.schema.indexes().some(([keys, opts]) => opts.unique && keys.hotelId === 1 && keys.hallId === 1)).toBe(true);
  });

  test('HallLayout requires dimensions for each hall', async () => {
    const missingHall = new HallLayout({ hotelId: new mongoose.Types.ObjectId() });
    await expect(missingHall.validate()).rejects.toThrow();
    const missingDimensions = new HallLayout({
      hotelId: new mongoose.Types.ObjectId(),
      hallId: new mongoose.Types.ObjectId(),
    });
    await expect(missingDimensions.validate()).rejects.toThrow();
  });

  test('Event Layout keeps venue/hall references independent of the hall base', async () => {
    const layout = new Layout({
      eventId: new mongoose.Types.ObjectId(),
      venueId: new mongoose.Types.ObjectId(),
      hallId: new mongoose.Types.ObjectId(),
      canvasWidth: 1400,
      canvasHeight: 900,
      widthMeters: 28,
      heightMeters: 18,
      walls: [wall()],
      items: [item()],
    });
    await expect(layout.validate()).resolves.toBeUndefined();
    expect(layout.status).toBe('draft');
    expect(layout.canvasWidth).toBe(1400);
    expect(layout.canvasHeight).toBe(900);
    expect(layout.hallId).toBeDefined();
  });
});
