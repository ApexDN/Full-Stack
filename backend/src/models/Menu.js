import mongoose from 'mongoose';

const menuSchema = new mongoose.Schema(
  {
    hotelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hotel',
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    options: {
      type: [String],
      default: []
    },
    pricePerPerson: {
      type: Number,
      required: true,
      min: 0
    },
    type: {
      type: String,
      required: true
    }
  },
  { timestamps: true }
);

export const Menu = mongoose.model('Menu', menuSchema);