import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  name: { type: String, required: true, trim: true },
  contact: { type: String, default: '' },
  serviceCategory: { type: String, default: '' },
  notes: { type: String, default: '' }
}, { timestamps: true });

export const Supplier = mongoose.model('Supplier', supplierSchema);