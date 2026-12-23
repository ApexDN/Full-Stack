import { StageCue } from '../models/StageCue.js';
import { sendMail } from './mailService.js';
import { config } from '../config/env.js';
import { eventBus } from './eventBus.js';


/** Pure timing helper: which reminders are due for a cue at the given time. */
export function dueReminders(now, cue) {
  const t = new Date(now).getTime();
  const start = new Date(cue.startTime).getTime();
  const due = [];
  if (!cue.reminder30SentAt && t >= start - 30 * 60000 && t < start - 10 * 60000) due.push('30min');
  if (!cue.reminder10SentAt && t >= start - 10 * 60000 && t < start) due.push('10min');
  return due;
}

/**
 * Checks stage cues due for 30-min and 10-min reminders and sends once each.
 * Uses an optional clock offset (CLOCK_OFFSET_MIN) for demo/testing without waiting.
 */
export async function runCueReminders(nowOverride = null) {
  const now = nowOverride ? new Date(nowOverride) : new Date(Date.now() + (Number(config.clockOffsetMin || 0) * 60000));
  const results = [];

  const cues = await StageCue.find({
    status: { $nin: ['Cancelled'] },
    $or: [
      { reminder30SentAt: null },
      { reminder10SentAt: null }
    ]
  });

  for (const cue of cues) {
    const due = dueReminders(now, cue);
    let reminderSent = false;

    if (due.includes('30min')) {
      const r = await sendMail({
        to: cue.performerEmail,
        subject: `Reminder: your performance "${cue.title}" starts in 30 minutes`,
        text: `Hello ${cue.performerName || 'performer'},\n\nYour act "${cue.title}" is scheduled to start at ${cue.startTime.toISOString()}. This is an automatic 30-minute reminder from EventFlow EMS.`
      });
      cue.reminder30SentAt = new Date();
      cue.dispatchLog.push({ type: '30min', status: r.status === 'sent' ? 'sent' : 'failed' });
      eventBus.emit('notification.new', { eventId: cue.eventId, type: 'cue-reminder', cueId: cue._id, reminder: '30min', status: r.status });
      reminderSent = true;
      results.push({ cueId: cue._id, type: '30min', status: r.status });
    }

    if (due.includes('10min')) {
      const r = await sendMail({
        to: cue.performerEmail,
        subject: `Stage cue: "${cue.title}" starts in 10 minutes`,
        text: `Hello ${cue.performerName || 'performer'},\n\nPlease be ready. Your act "${cue.title}" starts in 10 minutes at ${cue.startTime.toISOString()}.`
      });
      cue.reminder10SentAt = new Date();
      cue.dispatchLog.push({ type: '10min', status: r.status === 'sent' ? 'sent' : 'failed' });
      eventBus.emit('notification.new', { eventId: cue.eventId, type: 'cue-reminder', cueId: cue._id, reminder: '10min', status: r.status });
      reminderSent = true;
      results.push({ cueId: cue._id, type: '10min', status: r.status });
    }

    if (cue.isModified()) await cue.save();
    if (reminderSent) {
      eventBus.emit('cue.updated', { eventId: cue.eventId, cue, action: 'updated' });
    }
  }

  return results;
}
