import mongoose from 'mongoose';

const eventTemplateSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  eventType: { type: String, default: 'General' },
  checklist: [{ title: String, priority: { type: String, default: 'Medium' } }],
  requirements: [{ category: String, title: String }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

export const EventTemplate = mongoose.model('EventTemplate', eventTemplateSchema);
