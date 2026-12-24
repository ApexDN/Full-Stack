import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', default: null },
  type: { type: String, default: 'update' },
  message: { type: String, required: true },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
}, { timestamps: true });

export const Notification = mongoose.model('Notification', notificationSchema);
