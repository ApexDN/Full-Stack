import mongoose from 'mongoose';

// Validate calendar date
export const isDateOnly = (value) => {

  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const parsed = new Date(
    value + 'T00:00:00.000Z'
  );

  return !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value;
};

// Validate time format
const isTime = (value) =>
  /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const timeField = {
  type: String,
  default: '',
  validate: {
    validator: (v) => v === '' || isTime(v),
    message: 'Time must be HH:mm'
  }
};

// Reference other MongoDB collections
const ref = (model) => ({
  type: mongoose.Schema.Types.ObjectId,
  ref: model,
  default: null
});

// Event database schema
const eventSchema = new mongoose.Schema({

  title: {
    type: String,
    trim: true,
    maxlength: 150,
    default: ''
  },

  description: {
    type: String,
    trim: true,
    maxlength: 5000,
    default: ''
  },

  category: {
    type: String,
    trim: true,
    maxlength: 80,
    default: ''
  },

  date: {
    type: Date,
    default: null,
    validate: {
      validator: (v) =>
        !v || v.toISOString().endsWith('T00:00:00.000Z'),
      message: 'Date must be a UTC calendar day'
    }
  },

  startTime: timeField,

  endTime: timeField,

  venueId: ref('Hotel'),

  venueType: {
    type: String,
    enum: ['hotel', 'own'],
    default: null
  },

  hallId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },

  menuId: ref('Menu'),

  guestCount: {
    type: Number,
    min: 1,
    default: null,
    validate: {
      validator: (v) =>
        v == null || Number.isSafeInteger(v),
      message: 'Guest count must be a whole number'
    }
  },

  organizerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    immutable: true
  },

  status: {
    type: String,
    enum: [
      'draft',
      'published',
      'completed',
      'cancelled'
    ],
    default: 'draft'
  },

  moderationStatus: {
    type: String,
    enum: [
      'pending',
      'approved',
      'rejected',
      'suspended'
    ],
    default: 'pending'
  }

}, {
  timestamps: true,
  optimisticConcurrency: true
});

// Database indexes
eventSchema.index({ organizerId: 1, date: 1 });
eventSchema.index({ status: 1, date: 1 });
eventSchema.index({ venueId: 1, date: 1 });

// Validate required fields before publishing
export function publishErrors(event) {

  const errors = [];

  const requiredFields = [
    'title',
    'description',
    'category',
    'date',
    'startTime',
    'endTime',
    'guestCount'
  ];

  for (const field of requiredFields) {
    if (!event[field]) {
      errors.push(field + ' is required');
    }
  }

  if (!event.venueId && event.venueType !== 'own') {
    errors.push('venueId is required');
  }

  if (
    event.startTime &&
    event.endTime &&
    event.startTime >= event.endTime
  ) {
    errors.push(
      'End time must be after start time on the same day'
    );
  }

  return errors;
}

// Validate event before saving
eventSchema.pre('validate', function (next) {

  if (
    this.startTime &&
    this.endTime &&
    this.startTime >= this.endTime
  ) {
    this.invalidate(
      'endTime',
      'End time must be after start time on the same day'
    );
  }

  if (this.venueType === 'own' && this.venueId) {
    this.invalidate(
      'venueType',
      'Own-place events cannot be linked to a hotel'
    );
  }

  if (this.venueType === 'hotel' && !this.venueId) {
    this.invalidate(
      'venueId',
      'Select a hotel venue'
    );
  }

  if (this.status === 'published') {
    for (const error of publishErrors(this)) {
      this.invalidate('status', error);
    }
  }

  next();
});

// Export Event model
export const Event = mongoose.model(
  'Event',
  eventSchema
);
