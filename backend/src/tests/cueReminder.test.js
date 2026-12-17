import { dueReminders } from '../services/cueReminderService.js';

const start = new Date('2026-12-20T20:00:00Z').getTime();
const cue = { startTime: new Date(start), reminder30SentAt: null, reminder10SentAt: null };

describe('Cue reminder timing (no DB)', () => {
  it('fires 30min reminder at 19:30 but not 10min', () => {
    expect(dueReminders(new Date(start - 30 * 60000), cue)).toEqual(['30min']);
  });

  it('fires 10min reminder at 19:50 but not 30min', () => {
    expect(dueReminders(new Date(start - 10 * 60000), cue)).toEqual(['10min']);
  });

  it('fires nothing before 30min window', () => {
    expect(dueReminders(new Date(start - 45 * 60000), cue)).toEqual([]);
  });

  it('does not re-send already sent reminders', () => {
    const sent = { ...cue, reminder30SentAt: new Date(), reminder10SentAt: new Date() };
    expect(dueReminders(new Date(start - 5 * 60000), sent)).toEqual([]);
  });

  it('does not fire after the act starts', () => {
    expect(dueReminders(new Date(start + 60000), cue)).toEqual([]);
  });
});
