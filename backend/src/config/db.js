import mongoose from 'mongoose';
import { env } from './env.js';
import { createServiceLogger } from '../common/logger.js';

const log = createServiceLogger('database');

export async function connectDB(uri = env.MONGODB_URI) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(uri);
  log.info('MongoDB connected');
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
