import mongoose from 'mongoose';

// Floor-plan item: { id, type, x, y, w, h, rotation, label, color }
const layoutItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    w: { type: Number, required: true, min: 0 },
    h: { type: Number, required: true, min: 0 },
    rotation: { type: Number, default: 0 },
    label: { type: String, default: '', trim: true },
    color: { type: String, default: '', trim: true },
  },
  { _id: false, id: false },
);

const layoutSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    venueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hotel',
      default: null,
    },
    hallId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    name: {
      type: String,
      default: '',
      trim: true,
      maxlength: 150,
    },
    canvasWidth: {
      type: Number,
      default: 1200,
      min: 1,
    },
    canvasHeight: {
      type: Number,
      default: 800,
      min: 1,
    },
    items: {
      type: [layoutItemSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['draft', 'sent'],
      default: 'draft',
    },
    sentAt: {
      type: Date,
      default: null,
    },
    sentBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true },
);

layoutSchema.index({ eventId: 1, createdAt: -1 });

export const Layout = mongoose.model('Layout', layoutSchema);
