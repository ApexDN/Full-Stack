import mongoose from 'mongoose';

const hallLayoutItemSchema = new mongoose.Schema(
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

// Hotel-owned base layout for a specific hall. One layout per hotel hall.
const hallLayoutSchema = new mongoose.Schema(
  {
    hotelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hotel',
      required: true,
      index: true,
    },
    hallId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    canvasWidth: {
      type: Number,
      required: true,
      min: 1,
      default: 1200,
    },
    canvasHeight: {
      type: Number,
      required: true,
      min: 1,
      default: 800,
    },
    items: {
      type: [hallLayoutItemSchema],
      default: [],
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true },
);

hallLayoutSchema.index({ hotelId: 1, hallId: 1 }, { unique: true });

export const HallLayout = mongoose.model('HallLayout', hallLayoutSchema);
