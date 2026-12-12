import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB(uri = env.mongoUri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);

  const options = {
    autoIndex: true,
    serverSelectionTimeoutMS: 10000,
  };

  try {
    const conn = await mongoose.connect(uri, options);
    return conn.connection;
  } catch (error) {
    // Windows / local router DNS resolvers often block Node's c-ares SRV lookups for mongodb+srv://
    if (uri.startsWith('mongodb+srv://') && /querySrv/i.test(error?.message || '')) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      const conn = await mongoose.connect(uri, options);
      return conn.connection;
    }
    throw error;
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
