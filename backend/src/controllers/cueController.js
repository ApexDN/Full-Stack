import { StageCue } from '../models/StageCue.js';
import { ok, fail } from '../utils/response.js';
import { emitDomain } from '../services/eventBus.js';
import { sendMail, buildBrandedEmail, formatEmailDateTime } from '../services/mailService.js';

const list = async (req, res) => {
  try {
    const cues = await StageCue.find({ eventId: req.params.eventId }).sort({ startTime: 1 });
    return ok(res, cues, 'Stage cues retrieved');
  } catch (err) { return fail(res, err.message, 500); }
};

const getOne = async (req, res) => {
  try {
    const cue = await StageCue.findOne({ _id: req.params.id, eventId: req.params.eventId });
    if (!cue) return fail(res, 'Stage cue not found', 404);
    return ok(res, cue, 'Stage cue retrieved');
  } catch (err) { return fail(res, err.message, 500); }
};

const create = async (req, res) => {
  try {
    const cue = await StageCue.create({ ...req.body, eventId: req.params.eventId });
    emitDomain('cue.updated', { eventId: req.params.eventId, cue, action: 'created' });
    return ok(res, cue, 'Stage cue created', 201);
  } catch (err) { return fail(res, err.message, 400); }
};

const update = async (req, res) => {
  try {
    const cue = await StageCue.findOneAndUpdate(
      { _id: req.params.id, eventId: req.params.eventId },
      req.body,
      { new: true, runValidators: true }
    );
    if (!cue) return fail(res, 'Stage cue not found', 404);
    emitDomain('cue.updated', { eventId: req.params.eventId, cue, action: 'updated' });
    return ok(res, cue, 'Stage cue updated');
  } catch (err) { return fail(res, err.message, 400); }
};

const remove = async (req, res) => {
  try {
    const cue = await StageCue.findOneAndDelete({ _id: req.params.id, eventId: req.params.eventId });
    if (!cue) return fail(res, 'Stage cue not found', 404);
    emitDomain('cue.updated', { eventId: req.params.eventId, cue, action: 'deleted' });
    return ok(res, {}, 'Stage cue deleted');
  } catch (err) { return fail(res, err.message, 500); }
};

const setStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const cue = await StageCue.findOneAndUpdate(
      { _id: req.params.id, eventId: req.params.eventId },
      { status },
      { new: true, runValidators: true }
    );
    if (!cue) return fail(res, 'Stage cue not found', 404);
    emitDomain('cue.updated', { eventId: req.params.eventId, cue, action: 'status' });
    return ok(res, cue, 'Cue status updated');
  } catch (err) { return fail(res, err.message, 400); }
};

// Manual "Send cue email now" from the Live Stage Console header.
const sendReminderNow = async (req, res) => {
  try {
    const cue = await StageCue.findOne({ _id: req.params.id, eventId: req.params.eventId });
    if (!cue) return fail(res, 'Stage cue not found', 404);
    if (!cue.performerEmail) return fail(res, 'Cue has no performer email', 400);
    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
    const r = await sendMail({
      to: cue.performerEmail,
      subject: `Stage cue: "${cue.title}" starts soon`,
      text: `Hello ${cue.performerName || 'performer'},\n\nThis is a manual cue reminder from EventFlow EMS. Your act "${cue.title}" is scheduled to start at ${new Date(cue.startTime).toISOString()}. Please be ready.`,
      html: buildBrandedEmail({
        title: 'Your performance starts soon',
        intro: `Hello ${cue.performerName || 'performer'}, this is a cue reminder from the stage manager. Please be ready — your act is coming up shortly.`,
        details: [
          { label: 'Act', value: cue.title },
          { label: 'Performer', value: cue.performerName || 'Performer' },
          { label: 'Start time', value: formatEmailDateTime(cue.startTime) },
          ...(cue.durationMin ? [{ label: 'Duration', value: `${cue.durationMin} minutes` }] : [])
        ],
        ctaLabel: 'Open Live Stage Console',
        ctaUrl: `${frontendBase}/events/${cue.eventId}/console`,
        logoUrl: `${frontendBase}/stitch/login/logo.png`
      })
    });
    const entry = { type: 'manual', status: r.status === 'sent' ? 'sent' : 'failed' };
    if (r.reason) entry.error = r.reason;
    cue.dispatchLog.push(entry);
    await cue.save();
    emitDomain('cue.updated', { eventId: req.params.eventId, cue, action: 'updated' });
    emitDomain('notification.new', { eventId: req.params.eventId, type: 'cue-reminder', cueId: cue._id, reminder: 'manual', status: r.status });
    return ok(res, cue, 'Cue email sent');
  } catch (err) { return fail(res, err.message, 500); }
};

const logs = async (req, res) => {
  try {
    const cues = await StageCue.find({ eventId: req.params.eventId }).select('title performerEmail dispatchLog reminder30SentAt reminder10SentAt');
    return ok(res, cues, 'Dispatch logs retrieved');
  } catch (err) { return fail(res, err.message, 500); }
};

export const cueController = { list, getOne, create, update, remove, setStatus, logs, sendReminderNow };
