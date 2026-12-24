import mongoose from 'mongoose';

const ticketTierSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  description: { type: String, trim: true, default: '' },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1 },
  sold: { type: Number, default: 0, min: 0 },
  saleStart: { type: Date, default: null },
  saleEnd: { type: Date, default: null },
  promoCodes: [{
    code: { type: String, uppercase: true, trim: true },
    discountPercent: { type: Number, min: 1, max: 100 }
  }],
  isFree: { type: Boolean, default: false }
}, { timestamps: true });

ticketTierSchema.pre('validate', function (next) {
  if (this.isFree) this.price = 0;
  if (this.saleStart && this.saleEnd && this.saleStart >= this.saleEnd) {
    this.invalidate('saleEnd', 'Sale end must be after sale start');
  }
  if (this.sold > this.quantity) {
    this.invalidate('quantity', 'Quantity cannot be less than tickets already sold');
  }
  next();
});

export const TicketTier = mongoose.model('TicketTier', ticketTierSchema);