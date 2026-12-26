import { Router } from 'express';
import mongoose from 'mongoose';
import { Notification } from '../models/Notification.js';
import { eventBus } from '../services/eventBus.js';
import { protect, allowRoles } from '../middleware/auth.js';
import { ok, fail } from '../utils/response.js';

// Works out the kind and text of a notification from what was sent
export function describeNotification(payload) {
  const booking = payload.data?.performerId ? payload : null;
  const type = payload.type || (booking ? 'booking' : payload.cue ? 'cue' : 'update');
  const title = payload.title || payload.cue?.title || (booking ? 'Performer booking' : 'Event update');
  const detail = payload.reminder
    ? `${payload.reminder} reminder email${payload.status ? ` (${payload.status})` : ''}`
    : payload.action || 'updated';
  return { type, message: payload.message || `${title}: ${detail}` };
}

// Some events reach the bus twice with the same object, so remember them
const seen = new WeakSet();

// Save every notification sent on the shared event bus
eventBus.on('notification.new', async (payload = {}) => {
  if (payload.stored || seen.has(payload) || mongoose.connection.readyState !== 1) return;
  seen.add(payload);
  try {
    const saved = await Notification.create({
      userId: payload.userId || null,
      eventId: payload.eventId || null,
      ...describeNotification(payload)
    });
    // Send it again so open screens update live
    eventBus.emit('notification.new', {
      ...saved.toObject(), stored: true,
      userId: payload.userId, role: payload.userId ? undefined : 'organizer'
    });
  } catch (err) { console.error('Notification not saved:', err.message); }
});

const router = Router();
router.use(protect, allowRoles('organizer', 'platform_admin'));

const mine = (req) => ({ $or: [{ userId: null }, { userId: req.user._id }] });

router.get('/', async (req, res) => {
  try {
    const docs = await Notification.find(mine(req)).sort({ createdAt: -1 }).limit(50).lean();
    const me = String(req.user._id);
    return ok(res, docs.map(({ readBy = [], ...n }) => ({ ...n, read: readBy.some((id) => String(id) === me) })));
  } catch (err) { return fail(res, err.message, 500); }
});

router.patch('/read-all', async (req, res) => {
  try {
    await Notification.updateMany(mine(req), { $addToSet: { readBy: req.user._id } });
    return ok(res, null, 'All marked as read');
  } catch (err) { return fail(res, err.message, 500); }
});

router.patch('/:id/read', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return fail(res, 'Invalid id');
    const doc = await Notification.findOneAndUpdate(
      { _id: req.params.id, ...mine(req) }, { $addToSet: { readBy: req.user._id } }, { new: true });
    if (!doc) return fail(res, 'Notification not found', 404);
    return ok(res, doc, 'Marked as read');
  } catch (err) { return fail(res, err.message, 500); }
});

export default router;
