import mongoose from 'mongoose';

export const BOOKING_STATUSES = ['Pending', 'Confirmed', 'Cancelled'];

// Allowed status changes. Anything not listed here is rejected.
export const BOOKING_TRANSITIONS = {
  Pending: ['Confirmed', 'Cancelled'],
  Confirmed: ['Cancelled'],
  Cancelled: []
};

export const canTransition = (from, to) => (BOOKING_TRANSITIONS[from] || []).includes(to);

const isTime = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

const bookingSchema = new mongoose.Schema(
  {
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    performerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Performer', required: true, index: true },
    // Copied from the performer when booked, so the booking still reads correctly
    // if the performer is later edited or deleted.
    performerName: { type: String, required: true, trim: true },
    performerEmail: { type: String, trim: true, lowercase: true, default: '' },
    date: { type: Date, required: true }, // UTC midnight, same as Event.date
    startTime: {
      type: String,
      required: true,
      validate: { validator: isTime, message: 'Start time must be HH:mm' }
    },
    durationMin: { type: Number, min: 1, max: 720, default: 30 },
    fee: { type: Number, min: 0, default: 0 },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    status: { type: String, enum: BOOKING_STATUSES, default: 'Pending' },
    cueId: { type: mongoose.Schema.Types.ObjectId, ref: 'StageCue', default: null },
    confirmedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancelReason: { type: String, trim: true, maxlength: 500, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true }
  },
  { timestamps: true }
);

bookingSchema.index({ performerId: 1, date: 1, status: 1 });

export const Booking = mongoose.model('Booking', bookingSchema);
