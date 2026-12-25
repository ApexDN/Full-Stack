export const MAX_LAYOUT_ITEMS = 500;
const NUMERIC_FIELDS = ['x', 'y', 'w', 'h'];

function bad(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

const isFiniteNumber = (value) =>
  typeof value === 'number' && Number.isFinite(value);

export function validateLayoutItem(item, index) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    bad(`items[${index}] must be an object`);
  }
  if (typeof item.id !== 'string' || !item.id.trim()) {
    bad(`items[${index}].id is required`);
  }
  if (typeof item.type !== 'string' || !item.type.trim()) {
    bad(`items[${index}].type is required`);
  }
  for (const field of NUMERIC_FIELDS) {
    if (!isFiniteNumber(item[field])) {
      bad(`items[${index}].${field} must be a finite number`);
    }
  }
  if (item.w < 0 || item.h < 0) {
    bad(`items[${index}] width and height must be non-negative`);
  }
  const rotation = item.rotation === undefined ? 0 : item.rotation;
  if (!isFiniteNumber(rotation)) {
    bad(`items[${index}].rotation must be a finite number`);
  }
  for (const field of ['label', 'color']) {
    if (item[field] !== undefined && typeof item[field] !== 'string') {
      bad(`items[${index}].${field} must be a string`);
    }
  }

  return {
    id: item.id.trim(),
    type: item.type.trim(),
    x: item.x,
    y: item.y,
    w: item.w,
    h: item.h,
    rotation,
    label: (item.label || '').trim(),
    color: (item.color || '').trim(),
  };
}

export function validateLayoutItems(items) {
  if (!Array.isArray(items)) bad('items must be an array');
  if (items.length > MAX_LAYOUT_ITEMS) {
    bad(`items must not exceed ${MAX_LAYOUT_ITEMS} entries`);
  }
  return items.map(validateLayoutItem);
}

export function validateCanvasDimension(value, field) {
  if (!isFiniteNumber(value) || value < 1) {
    bad(`${field} must be a positive number`);
  }
  return value;
}
