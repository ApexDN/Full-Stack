import mongoose from 'mongoose';

const budgetSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, unique: true },
  amount: { type: Number, required: true, min: 0 }
}, { timestamps: true });

export const Budget = mongoose.model('Budget', budgetSchema);