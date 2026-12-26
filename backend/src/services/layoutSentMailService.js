import { eventBus } from './eventBus.js';
import { Hotel } from '../models/Hotel.js';
import { User } from '../models/User.js';
import { Event } from '../models/Event.js';
import { sendMail, buildBrandedEmail, formatEmailDateTime } from './mailService.js';

function frontendUrl() {
  return (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

export async function notifyHotelAdminsOfLayout(payload = {}) {
  const venueId = payload.venueId || payload.data?.venueId;
  if (!venueId) return { status: 'skipped', reason: 'no venue' };

  const [hotel, event] = await Promise.all([
    Hotel.findById(venueId).select('name location ownerId'),
    payload.eventId ? Event.findById(payload.eventId).select('title date') : null
  ]);

  const admins = await User.find({ role: 'hotel_admin', hotelId: venueId, isActive: true }).select('email name');
  let recipients = admins.map((u) => u.email).filter(Boolean);

  // Fallback: hotel owner account email (if any)
  if (!recipients.length && hotel?.ownerId) {
    const owner = await User.findOne({ _id: hotel.ownerId, isActive: true }).select('email');
    if (owner?.email) recipients = [owner.email];
  }

  if (!recipients.length) return { status: 'skipped', reason: 'no hotel recipients' };

  const eventTitle = event?.title || 'Event';
  const hotelName = hotel?.name || 'your hotel';
  const itemCount = Array.isArray(payload.data?.items) ? payload.data.items.length : 0;
  const link = `${frontendUrl()}/hotel-admin`;

  const subject = `New floor plan sent: ${eventTitle}`;
  const text = `Hello,\n\nA floor plan was sent for "${eventTitle}" at ${hotelName}.\n\nItems: ${itemCount}\nEvent date: ${event?.date ? new Date(event.date).toISOString().slice(0, 10) : 'Not set'}\n\nOpen the hotel dashboard to review it:\n${link}\n\n- EventFlow EMS`;
  const html = buildBrandedEmail({
    title: 'New floor plan sent to your hotel',
    intro: `Hello, the event team has sent a floor plan for "${eventTitle}". Please review it in your hotel dashboard ahead of the event.`,
    details: [
      { label: 'Event', value: eventTitle },
      { label: 'Hotel', value: hotelName },
      { label: 'Event date', value: event?.date ? formatEmailDateTime(event.date) : 'Not set' },
      { label: 'Layout items', value: String(itemCount) }
    ],
    ctaLabel: 'Open Hotel Dashboard',
    ctaUrl: link,
    logoUrl: `${frontendUrl()}/stitch/login/logo.png`
  });

  const results = [];
  for (const to of recipients) {
    try {
      const r = await sendMail({ to, subject, text, html });
      results.push({ to, status: r.status || 'sent' });
    } catch (err) {
      console.error('[layout email] failed:', to, err.message);
      results.push({ to, status: 'failed', error: err.message });
    }
  }
  return { status: 'sent', recipients: results.length, results };
}

export function startLayoutSentMailListener() {
  eventBus.on('layout.sent', async (payload) => {
    try {
      const out = await notifyHotelAdminsOfLayout(payload);
      if (out.status !== 'skipped') console.log('[layout email]', out.status, 'recipients=', out.recipients || 0);
    } catch (err) {
      console.error('[layout email] error:', err.message);
    }
  });
  console.log('[layout email] listener started');
}
