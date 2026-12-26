import mongoose from 'mongoose';

// Ballroom bookings the hotel records itself (phone and walk-in enquiries)
const hallBookingSchema = new mongoose.Schema(
  {
    hotelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', required: true, index: true },
    hallId: { type: mongoose.Schema.Types.ObjectId, required: true },
    eventName: { type: String, required: true, trim: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    guestCount: { type: Number, required: true, min: 1 },
    contactPerson: { type: String, required: true, trim: true },
    contactNumber: { type: String, required: true, trim: true },
    status: { type: String, enum: ['Pending', 'Confirmed', 'Cancelled'], default: 'Pending' }
  },
  { timestamps: true }
);

export const HallBooking = mongoose.model('HallBooking', hallBookingSchema);
