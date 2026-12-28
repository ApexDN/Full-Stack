export const PIXELS_PER_METER = 50;

export const PALETTE_ITEMS = [
  { icon: '◉', name: 'Round Table', type: 'round-table', category: 'table', width: 1.8 * PIXELS_PER_METER, height: 1.8 * PIXELS_PER_METER, color: '#7d39eb' },
  { icon: '▭', name: 'Rectangular Table', type: 'rectangular-table', category: 'table', width: 2.4 * PIXELS_PER_METER, height: 1.5 * PIXELS_PER_METER, color: '#7d39eb' },
  { icon: '♙', name: 'Banquet Chair', type: 'banquet-chair', category: 'seating', width: 0.6 * PIXELS_PER_METER, height: 0.6 * PIXELS_PER_METER, color: '#6540a5' },
  { icon: '▰', name: 'Main Stage', type: 'main-stage', category: 'venue', width: 5 * PIXELS_PER_METER, height: 2 * PIXELS_PER_METER, color: '#5933a1' },
  { icon: '▦', name: 'Sound Booth', type: 'sound-booth', category: 'venue', width: 2.5 * PIXELS_PER_METER, height: 1.5 * PIXELS_PER_METER, color: '#6540a5' },
  { icon: '▤', name: 'Buffet Station', type: 'buffet-station', category: 'venue', width: 3 * PIXELS_PER_METER, height: 1.3 * PIXELS_PER_METER, color: '#6540a5' },
  { icon: '⇥', name: 'Entry Gate', type: 'entry-gate', category: 'venue', width: 2 * PIXELS_PER_METER, height: 1.1 * PIXELS_PER_METER, color: '#6540a5' },
];

const BY_TYPE = new Map(PALETTE_ITEMS.map((item) => [item.type, item]));

export function paletteMeta(type) {
  return BY_TYPE.get(type) || {
    name: type || 'Object',
    category: 'venue',
    icon: '◈',
    color: '#6540a5',
  };
}

export function toCanvasObject(item) {
  const meta = paletteMeta(item.type);
  return {
    id: item.id,
    type: item.type,
    name: item.label || meta.name,
    category: meta.category,
    x: Number(item.x) || 0,
    y: Number(item.y) || 0,
    width: Number(item.w) || meta.width || 40,
    height: Number(item.h) || meta.height || 40,
    rotation: Number(item.rotation) || 0,
    color: item.color || meta.color,
  };
}

export function toLayoutItem(object) {
  return {
    id: object.id,
    type: object.type,
    x: Number(object.x),
    y: Number(object.y),
    w: Number(object.width),
    h: Number(object.height),
    rotation: Number(object.rotation) || 0,
    label: object.name || paletteMeta(object.type).name,
    color: object.color || '',
  };
}

export function toCanvasWall(wall) {
  return {
    ...wall,
    x1: Number(wall.x1) * PIXELS_PER_METER,
    y1: Number(wall.y1) * PIXELS_PER_METER,
    x2: Number(wall.x2) * PIXELS_PER_METER,
    y2: Number(wall.y2) * PIXELS_PER_METER,
  };
}

export function toLayoutWall(wall) {
  const x1 = Number(wall.x1) / PIXELS_PER_METER;
  const y1 = Number(wall.y1) / PIXELS_PER_METER;
  const x2 = Number(wall.x2) / PIXELS_PER_METER;
  const y2 = Number(wall.y2) / PIXELS_PER_METER;
  return {
    id: wall.id,
    x1: Number(x1.toFixed(4)),
    y1: Number(y1.toFixed(4)),
    x2: Number(x2.toFixed(4)),
    y2: Number(y2.toFixed(4)),
    lengthMeters: Number(Math.hypot(x2 - x1, y2 - y1).toFixed(2)),
  };
}

export function wallLengthMeters(wall) {
  return Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1) / PIXELS_PER_METER;
}

export function clampToCanvas(object, canvasWidth, canvasHeight) {
  const width = Math.max(20, Math.min(Number(object.width) || 20, canvasWidth));
  const height = Math.max(20, Math.min(Number(object.height) || 20, canvasHeight));
  return {
    ...object,
    width,
    height,
    x: Math.max(0, Math.min(Number(object.x) || 0, canvasWidth - width)),
    y: Math.max(0, Math.min(Number(object.y) || 0, canvasHeight - height)),
  };
}
