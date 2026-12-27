import mongoose from 'mongoose';

export const PERFORMER_CATEGORIES = [
  'singer',
  'band',
  'dj',
  'dancer',
  'magician',
  'mc',
  'comedian',
  'instrumentalist',
  'other'
];

export const AVAILABILITY_STATUSES = ['available', 'booked', 'blocked'];

// Dates are stored as UTC midnight, the same as the Event model,
// so a performer's day and an event's day compare directly.
export const toUtcDay = (value) => {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

const availabilitySchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    status: { type: String, enum: AVAILABILITY_STATUSES, required: true },
    note: { type: String, trim: true, maxlength: 200, default: '' }
  },
  { _id: false }
);

const performerSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: PERFORMER_CATEGORIES, required: true },
    genre: { type: String, trim: true, maxlength: 80, default: '' },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    feeMin: { type: Number, min: 0, default: 0 },
    feeMax: { type: Number, min: 0, default: 0 },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    contactEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      validate: {
        validator: (v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
        message: 'Contact email is not valid'
      }
    },
    contactPhone: { type: String, trim: true, default: '' },
    imageUrl: { type: String, trim: true, default: '' },
    sampleLinks: [{ type: String, trim: true }],
    // Largest audience the act suits (0 = no limit). Used for guest-fit scoring.
    maxAudience: { type: Number, min: 0, default: 0 },
    listingStatus: { type: String, enum: ['active', 'inactive'], default: 'active' },
    availability: [availabilitySchema],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true }
  },
  { timestamps: true }
);

performerSchema.index({ category: 1, listingStatus: 1 });
performerSchema.index({ 'availability.date': 1 });

performerSchema.pre('validate', function (next) {
  if (this.feeMax < this.feeMin) {
    this.invalidate('feeMax', 'Maximum fee must be greater than or equal to minimum fee');
  }

  // Normalise dates and reject the same day appearing twice.
  const seen = new Set();
  for (const slot of this.availability || []) {
    const day = toUtcDay(slot.date);
    if (!day) continue;
    slot.date = day;
    const key = day.toISOString().slice(0, 10);
    if (seen.has(key)) {
      this.invalidate('availability', `Date ${key} is listed more than once`);
      break;
    }
    seen.add(key);
  }
  next();
});

export const Performer = mongoose.model('Performer', performerSchema);
