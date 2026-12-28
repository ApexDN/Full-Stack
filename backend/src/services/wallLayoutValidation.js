export const MAX_WALLS = 300;

function bad(message) {
  const error = new Error(message);
  error.status = 400;
  throw error;
}

const isFiniteNumber = (value) =>
  typeof value === 'number' && Number.isFinite(value);

export function validateWallSegments(walls, widthMeters, heightMeters) {
  if (!Array.isArray(walls)) bad('walls must be an array');
  if (walls.length > MAX_WALLS) {
    bad(`walls must not exceed ${MAX_WALLS} entries`);
  }

  const ids = new Set();
  return walls.map((wall, index) => {
    if (!wall || typeof wall !== 'object' || Array.isArray(wall)) {
      bad(`walls[${index}] must be an object`);
    }
    if (typeof wall.id !== 'string' || !wall.id.trim()) {
      bad(`walls[${index}].id is required`);
    }
    if (ids.has(wall.id.trim())) {
      bad(`walls[${index}].id must be unique`);
    }
    ids.add(wall.id.trim());

    for (const field of ['x1', 'y1', 'x2', 'y2', 'lengthMeters']) {
      if (!isFiniteNumber(wall[field])) {
        bad(`walls[${index}].${field} must be a finite number`);
      }
    }

    for (const [field, value, limit] of [
      ['x1', wall.x1, widthMeters],
      ['x2', wall.x2, widthMeters],
      ['y1', wall.y1, heightMeters],
      ['y2', wall.y2, heightMeters],
    ]) {
      if (value < 0 || value > limit) {
        bad(`walls[${index}].${field} must be within the hall dimensions`);
      }
    }

    const measuredLength = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
    if (measuredLength <= 0 || wall.lengthMeters <= 0) {
      bad(`walls[${index}] must have a positive length`);
    }
    if (Math.abs(measuredLength - wall.lengthMeters) > 0.02) {
      bad(`walls[${index}].lengthMeters must match its endpoints`);
    }

    return {
      id: wall.id.trim(),
      x1: wall.x1,
      y1: wall.y1,
      x2: wall.x2,
      y2: wall.y2,
      lengthMeters: wall.lengthMeters,
    };
  });
}
