import cron from 'node-cron';
import { runCueReminders } from './cueReminderService.js';

/** Starts the once-per-minute reminder checker. */
export function startScheduler() {
  cron.schedule('* * * * *', async () => {
    try {
      const sent = await runCueReminders();
      if (sent.length) console.log(`[scheduler] dispatched ${sent.length} cue reminder(s)`, sent);
    } catch (err) {
      console.error('[scheduler] error:', err.message);
    }
  });
  console.log('[scheduler] cue reminder job started (every 1 min)');
}
