
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

let mongoServer;

export const connectTestDB = async () => {
  mongoServer = await MongoMemoryReplSet.create({
    binary: {
      version: '7.0.14'
    },
    replSet: {
      count: 1,
      storageEngine: 'wiredTiger'
    }
  });

  await mongoose.connect(mongoServer.getUri());
};

export const closeTestDB = async () => {
  await mongoose.disconnect();

  if (mongoServer) {
    await mongoServer.stop();
  }
};
