import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  dueDate: { type: Date, default: null },
  priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
  status: { type: String, enum: ['To Do', 'In Progress', 'Blocked', 'Completed'], default: 'To Do' },
  templateId: { type: mongoose.Schema.Types.ObjectId, ref: 'EventTemplate', default: null }
}, { timestamps: true });

export const Task = mongoose.model('Task', taskSchema);
