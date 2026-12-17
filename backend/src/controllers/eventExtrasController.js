import { EventTemplate } from '../models/EventTemplate.js';
import { Notepad } from '../models/Notepad.js';
import { Task } from '../models/Task.js';
import { Requirement } from '../models/Requirement.js';
import { ok, fail } from '../utils/response.js';

// Templates are global (not event-scoped)
export const listTemplates = async (_req, res) => {
  try { return ok(res, await EventTemplate.find().sort({ createdAt: -1 }), 'Templates retrieved'); }
  catch (err) { return fail(res, err.message, 500); }
};

export const createTemplate = async (req, res) => {
  try { return ok(res, await EventTemplate.create({ ...req.body, createdBy: req.user?._id }), 'Template created', 201); }
  catch (err) { return fail(res, err.message, 400); }
};

/** Apply a template to an event: creates starter tasks and requirements. */
export const applyTemplate = async (req, res) => {
  try {
    const tpl = await EventTemplate.findById(req.params.id);
    if (!tpl) return fail(res, 'Template not found', 404);
    const eventId = req.params.eventId;
    const tasks = await Task.insertMany(tpl.checklist.map(c => ({
      eventId, title: c.title, priority: c.priority || 'Medium', templateId: tpl._id
    })));
    const reqs = await Requirement.insertMany(tpl.requirements.map(r => ({
      eventId, category: r.category || 'General', title: r.title, source: 'template'
    })));
    return ok(res, { tasks, requirements: reqs }, 'Template applied');
  } catch (err) { return fail(res, err.message, 500); }
};

/** Autosaved notepad: one document per event (upsert). */
export const getNotepad = async (req, res) => {
  try {
    const doc = await Notepad.findOne({ eventId: req.params.eventId });
    return ok(res, doc || { eventId: req.params.eventId, content: '' }, 'Notepad retrieved');
  } catch (err) { return fail(res, err.message, 500); }
};

export const saveNotepad = async (req, res) => {
  try {
    const doc = await Notepad.findOneAndUpdate(
      { eventId: req.params.eventId },
      { $set: { content: req.body.content || '', updatedBy: req.user?._id } },
      { new: true, upsert: true, runValidators: true }
    );
    return ok(res, doc, 'Notepad saved');
  } catch (err) { return fail(res, err.message, 400); }
};
