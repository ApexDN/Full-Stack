import mongoose from 'mongoose';

const hallWallSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    x1: { type: Number, required: true, min: 0 },
    y1: { type: Number, required: true, min: 0 },
    x2: { type: Number, required: true, min: 0 },
    y2: { type: Number, required: true, min: 0 },
    lengthMeters: { type: Number, required: true, min: 0 },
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
    widthMeters: {
      type: Number,
      required: true,
      min: 1,
    },
    heightMeters: {
      type: Number,
      required: true,
      min: 1,
    },
    walls: {
      type: [hallWallSchema],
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
