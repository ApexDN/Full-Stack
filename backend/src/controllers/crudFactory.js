import { ok, fail } from '../utils/response.js';

/** DRY generic CRUD controller for event-scoped entities. */
export function eventScopedCrud(Model) {
  const list = async (req, res) => {
    try {
      const docs = await Model.find({ eventId: req.params.eventId }).sort({ createdAt: -1 });
      return ok(res, docs, 'Records retrieved');
    } catch (err) { return fail(res, err.message, 500); }
  };

  const getOne = async (req, res) => {
    try {
      const doc = await Model.findOne({ _id: req.params.id, eventId: req.params.eventId });
      if (!doc) return fail(res, 'Record not found', 404);
      return ok(res, doc, 'Record retrieved');
    } catch (err) { return fail(res, err.message, 500); }
  };

  const create = async (req, res) => {
    try {
      const doc = await Model.create({ ...req.body, eventId: req.params.eventId });
      return ok(res, doc, 'Record created', 201);
    } catch (err) { return fail(res, err.message, 400); }
  };

  const update = async (req, res) => {
    try {
      const doc = await Model.findOneAndUpdate(
        { _id: req.params.id, eventId: req.params.eventId }, req.body,
        { new: true, runValidators: true }
      );
      if (!doc) return fail(res, 'Record not found', 404);
      return ok(res, doc, 'Record updated');
    } catch (err) { return fail(res, err.message, 400); }
  };

  const remove = async (req, res) => {
    try {
      const doc = await Model.findOneAndDelete({ _id: req.params.id, eventId: req.params.eventId });
      if (!doc) return fail(res, 'Record not found', 404);
      return ok(res, {}, 'Record deleted');
    } catch (err) { return fail(res, err.message, 500); }
  };

  return { list, getOne, create, update, remove };
}
