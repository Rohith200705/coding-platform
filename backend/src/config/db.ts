import mongoose from 'mongoose';
import dns from 'dns';
import { env } from './env';

// Use Google DNS to resolve MongoDB Atlas SRV records
// (local DNS may not support SRV lookups)
dns.setServers(['8.8.8.8', '8.8.4.4']);

const isValidMongoUri = (uri: string): boolean =>
  /^mongodb(\+srv)?:\/\/.+/i.test(uri.trim());

export const connectDB = async (): Promise<void> => {
  if (!env.MONGODB_URI) {
    throw new Error(
      'MONGODB_URI is not configured. Set MONGODB_URI to a valid mongodb:// or mongodb+srv:// connection string.'
    );
  }

  if (!isValidMongoUri(env.MONGODB_URI)) {
    throw new Error(
      `Invalid MongoDB URI scheme. Expected mongodb:// or mongodb+srv://, got: ${env.MONGODB_URI}`
    );
  }

  try {
    const conn = await mongoose.connect(env.MONGODB_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);

    // Drop old unique index on userId (replaced by compound index userId+course)
    try {
      const progressCollection = conn.connection.db!.collection('progresses');
      const indexes = await progressCollection.indexes();
      const hasOldIndex = indexes.some((idx: any) => idx.name === 'userId_1');
      if (hasOldIndex) {
        await progressCollection.dropIndex('userId_1');
        console.log('Dropped old userId_1 index on progresses collection');
      }
    } catch (e: any) {
      if (e.codeName !== 'IndexNotFound') {
        console.log('Index migration note:', e.message);
      }
    }
  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error}`);
    throw error;
  }
};
