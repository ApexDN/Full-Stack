import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  tierId: { type: mongoose.Schema.Types.ObjectId, ref: 'TicketTier', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  quantity: { type: Number, required: true, min: 1, max: 10 },
  unitPrice: { type: Number, required: true, min: 0 },
  promoCode: { type: String, default: null },
  discountPercent: { type: Number, default: 0, min: 0, max: 100 },
  total: { type: Number, required: true, min: 0 },
  attendee: {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: '' }
  },
  mealPreference: {
    type: String,
    enum: ['standard', 'vegetarian', 'vegan', 'halal', 'none'],
    default: 'standard'
  },
  payment: {
    method: { type: String, default: 'mock' },
    reference: { type: String, default: '' },
    paidAt: { type: Date, default: Date.now }
  },
  status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' }
}, { timestamps: true });

export const Order = mongoose.model('Order', orderSchema);