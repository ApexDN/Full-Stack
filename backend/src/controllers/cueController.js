import { StageCue } from '../models/StageCue.js';
import { ok, fail } from '../utils/response.js';
import { emitDomain } from '../services/eventBus.js';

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

const logs = async (req, res) => {
  try {
    const cues = await StageCue.find({ eventId: req.params.eventId }).select('title performerEmail dispatchLog reminder30SentAt reminder10SentAt');
    return ok(res, cues, 'Dispatch logs retrieved');
  } catch (err) { return fail(res, err.message, 500); }
};

export const cueController = { list, getOne, create, update, remove, setStatus, logs };
