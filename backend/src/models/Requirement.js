import mongoose from 'mongoose';

const requirementSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  category: { type: String, required: true, trim: true, default: 'General' },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  status: { type: String, enum: ['Pending', 'Confirmed', 'Completed'], default: 'Pending' },
  source: { type: String, default: 'client' }
}, { timestamps: true });

export const Requirement = mongoose.model('Requirement', requirementSchema);
