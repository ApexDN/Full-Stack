import mongoose from 'mongoose';
import { config } from './env.js';

export async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  await mongoose.connect(config.mongoUri);
  return mongoose.connection;
}
