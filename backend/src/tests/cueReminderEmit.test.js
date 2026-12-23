import { jest } from '@jest/globals';

const mockStageCue = { find: jest.fn() };

jest.unstable_mockModule('../models/StageCue.js', () => ({
  StageCue: mockStageCue
}));

const { runCueReminders } = await import('../services/cueReminderService.js');
const { eventBus } = await import('../services/eventBus.js');

const BASE = new Date('2026-12-20T19:35:00.000Z');

function fakeCue(startOffsetMin, modified = true) {
  return {
    _id: 'cue1',
    eventId: 'evt1',
    title: 'Test Act',
    performerName: 'Test Performer',
    performerEmail: 'test@example.com',
    startTime: new Date(BASE.getTime() + startOffsetMin * 60000),
    durationMin: 10,
    status: 'Scheduled',
    reminder30SentAt: null,
    reminder10SentAt: null,
    dispatchLog: [],
    isModified: jest.fn(() => modified),
    save: jest.fn(async () => {})
  };
}

describe('Cue reminder emits cue.updated (mocked model)', () => {
  afterEach(() => {
    mockStageCue.find.mockReset();
  });

  it('emits cue.updated after a 30min reminder is dispatched', async () => {
    const cue = fakeCue(25);
    mockStageCue.find.mockResolvedValue([cue]);
    const payloads = [];
    const handler = (p) => payloads.push(p);
    eventBus.on('cue.updated', handler);

    const results = await runCueReminders(BASE);
    eventBus.off('cue.updated', handler);

    expect(results).toEqual([{ cueId: 'cue1', type: '30min', status: 'sent' }]);
    expect(cue.save).toHaveBeenCalledTimes(1);
    expect(payloads).toHaveLength(1);
    expect(payloads[0].action).toBe('updated');
    expect(payloads[0].eventId).toBe('evt1');
    expect(payloads[0].cue.reminder30SentAt).toBeTruthy();
    expect(payloads[0].cue.dispatchLog[0].type).toBe('30min');
  });

  it('does not emit cue.updated when no reminder is due', async () => {
    const cue = fakeCue(60, false);
    mockStageCue.find.mockResolvedValue([cue]);
    const payloads = [];
    const handler = (p) => payloads.push(p);
    eventBus.on('cue.updated', handler);

    const results = await runCueReminders(BASE);
    eventBus.off('cue.updated', handler);

    expect(results).toEqual([]);
    expect(payloads).toHaveLength(0);
  });
});
