/**
 * Performer suggestion engine (pure functions — no database access).
 *
 * Score out of 100:
 *   availability 40 · budget 20 · type/theme 20 · guest fit 10 · no clash 10
 *
 * A performer marked "booked" or "blocked" on the event date is excluded.
 */

export const WEIGHTS = { availability: 40, budget: 20, type: 20, guestFit: 10, noClash: 10 };

const DAY_MS = 24 * 60 * 60 * 1000;

export const dayKey = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
};

const statusOn = (performer, key) => {
  const slot = (performer.availability || []).find((s) => dayKey(s.date) === key);
  return slot ? slot.status : null;
};

export function scoreAvailability(performer, date) {
  const key = dayKey(date);
  if (!key) return { points: WEIGHTS.availability / 2, reason: 'No date given', excluded: false };
  const status = statusOn(performer, key);
  if (status === 'booked' || status === 'blocked') {
    return { points: 0, reason: `Not available on ${key} (${status})`, excluded: true };
  }
  if (status === 'available') {
    return { points: WEIGHTS.availability, reason: `Confirmed available on ${key}`, excluded: false };
  }
  return { points: WEIGHTS.availability / 2, reason: `Availability not set for ${key}`, excluded: false };
}

export function scoreBudget(performer, budget) {
  if (budget == null || budget === '' || Number.isNaN(Number(budget))) {
    return { points: WEIGHTS.budget / 2, reason: 'No budget given' };
  }
  const b = Number(budget);
  const min = performer.feeMin || 0;
  const max = performer.feeMax || min;
  if (max <= b) return { points: WEIGHTS.budget, reason: `Fee ${min}-${max} is within budget ${b}` };
  if (min <= b) return { points: WEIGHTS.budget / 2, reason: `Fee ${min}-${max} may exceed budget ${b}` };
  return { points: 0, reason: `Fee from ${min} is over budget ${b}` };
}

export function scoreType(performer, type) {
  const wanted = String(type || '').trim().toLowerCase();
  if (!wanted) return { points: WEIGHTS.type / 2, reason: 'No type or theme given' };
  if ((performer.category || '').toLowerCase() === wanted) {
    return { points: WEIGHTS.type, reason: `Category matches "${wanted}"` };
  }
  const text = `${performer.genre || ''} ${performer.description || ''}`.toLowerCase();
  if (text.includes(wanted)) {
    return { points: WEIGHTS.type / 2, reason: `Genre/description mentions "${wanted}"` };
  }
  return { points: 0, reason: `Does not match "${wanted}"` };
}

export function scoreGuestFit(performer, guests) {
  const g = Number(guests);
  if (!guests || Number.isNaN(g)) return { points: WEIGHTS.guestFit / 2, reason: 'No guest count given' };
  if (!performer.maxAudience) return { points: WEIGHTS.guestFit, reason: 'No audience size limit' };
  if (g <= performer.maxAudience) {
    return { points: WEIGHTS.guestFit, reason: `Suits ${g} guests (max ${performer.maxAudience})` };
  }
  return { points: 0, reason: `${g} guests exceeds max audience ${performer.maxAudience}` };
}

// Back-to-back bookings are risky (travel, setup), so a booking the day
// before or after costs points.
export function scoreNoClash(performer, date) {
  const key = dayKey(date);
  if (!key) return { points: WEIGHTS.noClash, reason: 'No date to check for clashes' };
  const t = new Date(`${key}T00:00:00.000Z`).getTime();
  const neighbours = [dayKey(t - DAY_MS), dayKey(t + DAY_MS)];
  const clash = neighbours.some((k) => statusOn(performer, k) === 'booked');
  return clash
    ? { points: WEIGHTS.noClash / 2, reason: 'Booked on an adjacent day' }
    : { points: WEIGHTS.noClash, reason: 'No adjacent bookings' };
}

/** Score one performer. Returns null when the performer must not be suggested. */
export function scorePerformer(performer, criteria = {}) {
  if (performer.listingStatus && performer.listingStatus !== 'active') return null;

  const availability = scoreAvailability(performer, criteria.date);
  if (availability.excluded) return null;

  const parts = [
    availability,
    scoreBudget(performer, criteria.budget),
    scoreType(performer, criteria.type),
    scoreGuestFit(performer, criteria.guests),
    scoreNoClash(performer, criteria.date)
  ];

  return {
    score: parts.reduce((sum, p) => sum + p.points, 0),
    reasons: parts.map((p) => p.reason)
  };
}

/** Score, filter and sort a list of performers (highest score first, then rating). */
export function rankPerformers(performers, criteria = {}) {
  return performers
    .map((p) => {
      const result = scorePerformer(p, criteria);
      return result ? { performer: p, ...result } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || (b.performer.rating || 0) - (a.performer.rating || 0));
}
