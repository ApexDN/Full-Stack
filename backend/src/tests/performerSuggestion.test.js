// Chamika — unit tests for the performer suggestion engine (no database needed)
import {
  WEIGHTS,
  scoreAvailability,
  scoreBudget,
  scoreType,
  scoreGuestFit,
  scoreNoClash,
  scorePerformer,
  rankPerformers
} from '../services/performerSuggestion.js';

const EVENT_DAY = '2027-01-10';

const performer = (overrides = {}) => ({
  name: 'Test Act',
  category: 'band',
  genre: 'jazz',
  description: 'Live jazz band for weddings',
  feeMin: 50000,
  feeMax: 80000,
  rating: 4,
  maxAudience: 300,
  listingStatus: 'active',
  availability: [],
  ...overrides
});

const day = (date, status) => ({ date: new Date(`${date}T00:00:00.000Z`), status });

describe('Performer suggestion engine', () => {
  test('weights add up to 100', () => {
    const total = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
    expect(total).toBe(100);
  });

  describe('availability', () => {
    test('a performer booked on the event date is excluded', () => {
      const p = performer({ availability: [day(EVENT_DAY, 'booked')] });
      expect(scoreAvailability(p, EVENT_DAY).excluded).toBe(true);
      expect(scorePerformer(p, { date: EVENT_DAY })).toBeNull();
    });

    test('a performer blocked on the event date is excluded', () => {
      const p = performer({ availability: [day(EVENT_DAY, 'blocked')] });
      expect(scorePerformer(p, { date: EVENT_DAY })).toBeNull();
    });

    test('confirmed available scores full points, unknown scores half', () => {
      const available = performer({ availability: [day(EVENT_DAY, 'available')] });
      expect(scoreAvailability(available, EVENT_DAY).points).toBe(WEIGHTS.availability);
      expect(scoreAvailability(performer(), EVENT_DAY).points).toBe(WEIGHTS.availability / 2);
    });
  });

  describe('budget', () => {
    test('whole fee range within budget scores full points', () => {
      expect(scoreBudget(performer(), 100000).points).toBe(WEIGHTS.budget);
    });
    test('fee range overlapping the budget scores half', () => {
      expect(scoreBudget(performer(), 60000).points).toBe(WEIGHTS.budget / 2);
    });
    test('minimum fee over budget scores zero', () => {
      expect(scoreBudget(performer(), 20000).points).toBe(0);
    });
  });

  describe('type / theme', () => {
    test('exact category match scores full points (case-insensitive)', () => {
      expect(scoreType(performer(), 'BAND').points).toBe(WEIGHTS.type);
    });
    test('match in genre or description scores half', () => {
      expect(scoreType(performer(), 'wedding').points).toBe(WEIGHTS.type / 2);
    });
    test('no match scores zero', () => {
      expect(scoreType(performer(), 'magician').points).toBe(0);
    });
  });

  describe('guest fit and clashes', () => {
    test('too many guests scores zero', () => {
      expect(scoreGuestFit(performer(), 500).points).toBe(0);
      expect(scoreGuestFit(performer(), 200).points).toBe(WEIGHTS.guestFit);
    });
    test('a booking on the day before loses clash points', () => {
      const p = performer({ availability: [day('2027-01-09', 'booked')] });
      expect(scoreNoClash(p, EVENT_DAY).points).toBe(WEIGHTS.noClash / 2);
      expect(scoreNoClash(performer(), EVENT_DAY).points).toBe(WEIGHTS.noClash);
    });
  });

  describe('ranking', () => {
    test('a perfect match scores 100 and gives one reason per criterion', () => {
      const p = performer({ availability: [day(EVENT_DAY, 'available')] });
      const result = scorePerformer(p, { date: EVENT_DAY, budget: 100000, type: 'band', guests: 200 });
      expect(result.score).toBe(100);
      expect(result.reasons).toHaveLength(5);
    });

    test('inactive and unavailable performers are not returned; the rest are sorted by score', () => {
      const list = [
        performer({ name: 'Over budget', feeMin: 500000, feeMax: 600000 }),
        performer({ name: 'Best', availability: [day(EVENT_DAY, 'available')] }),
        performer({ name: 'Busy', availability: [day(EVENT_DAY, 'booked')] }),
        performer({ name: 'Hidden', listingStatus: 'inactive' })
      ];
      const ranked = rankPerformers(list, { date: EVENT_DAY, budget: 100000, type: 'band' });
      const names = ranked.map((r) => r.performer.name);
      expect(names).toEqual(['Best', 'Over budget']);
      expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
    });
  });
});
