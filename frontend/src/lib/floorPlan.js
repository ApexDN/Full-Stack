export const CANVAS_WIDTH = 1200;
export const CANVAS_HEIGHT = 800;

export const PALETTE_ITEMS = [
  { icon: '◉', name: 'Round Table', type: 'round-table', category: 'table', width: 100, height: 100, color: '#7d39eb' },
  { icon: '▭', name: 'Rectangular Table', type: 'rectangular-table', category: 'table', width: 140, height: 90, color: '#7d39eb' },
  { icon: '♙', name: 'Banquet Chair', type: 'banquet-chair', category: 'seating', width: 40, height: 40, color: '#6540a5' },
  { icon: '▰', name: 'Main Stage', type: 'main-stage', category: 'venue', width: 220, height: 90, color: '#5933a1' },
  { icon: '▦', name: 'Sound Booth', type: 'sound-booth', category: 'venue', width: 110, height: 75, color: '#6540a5' },
  { icon: '▤', name: 'Buffet Station', type: 'buffet-station', category: 'venue', width: 150, height: 65, color: '#6540a5' },
  { icon: '⇥', name: 'Entry Gate', type: 'entry-gate', category: 'venue', width: 100, height: 55, color: '#6540a5' },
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

export function clampToCanvas(object, canvasWidth = CANVAS_WIDTH, canvasHeight = CANVAS_HEIGHT) {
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
