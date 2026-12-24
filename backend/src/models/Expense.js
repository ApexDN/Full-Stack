import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  description: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  amount: { type: Number, required: true, min: 0 },
  date: { type: Date, default: Date.now },
  status: { type: String, enum: ['Pending', 'Approved', 'Paid'], default: 'Pending' },
  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', default: null }
}, { timestamps: true });

export const Expense = mongoose.model('Expense', expenseSchema);