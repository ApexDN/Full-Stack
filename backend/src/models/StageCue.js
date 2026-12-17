import mongoose from 'mongoose';

const stageCueSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  title: { type: String, required: true, trim: true },
  performerName: { type: String, default: '' },
  performerEmail: { type: String, default: '', lowercase: true, trim: true },
  startTime: { type: Date, required: true },
  durationMin: { type: Number, default: 10, min: 1 },
  responsible: { type: String, default: '' },
  status: { type: String, enum: ['Scheduled', 'Ready', 'In Progress', 'Completed', 'Cancelled'], default: 'Scheduled' },
  reminder30SentAt: { type: Date, default: null },
  reminder10SentAt: { type: Date, default: null },
  dispatchLog: [{
    type: { type: String, enum: ['30min', '10min', 'manual'], required: true },
    sentAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['sent', 'failed'], default: 'sent' },
    error: { type: String, default: '' }
  }]
}, { timestamps: true });

stageCueSchema.index({ eventId: 1, startTime: 1 });

export const StageCue = mongoose.model('StageCue', stageCueSchema);
