import mongoose from 'mongoose';

// Using a helper function rather than a module-level variable assignment.
// TypeScript's control-flow narrowing doesn't survive closure boundaries —
// `const uri = process.env.X; if (!uri) throw; someFunc(uri)` works at the
// call site but fails inside a nested async function body where TS re-widens
// the type to `string | undefined`. The helper returns `string` (never
// undefined) so every call site is correctly typed without non-null assertions.
function getMongoUri(): string {
  const uri = process.env.MONGODB_URI;
  console.log(uri);
  if (!uri) throw new Error('Missing required environment variable: MONGODB_URI');
  return uri;
}

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

// Reuse the connection across Next.js dev hot-reloads and across
// invocations on the same serverless instance in production. Without this,
// every API call would open a brand-new MongoDB connection and quickly
// exhaust the connection pool.
declare global {
  // eslint-disable-next-line no-var
  var _mongooseCache: MongooseCache | undefined;
}

const cache: MongooseCache = global._mongooseCache ?? { conn: null, promise: null };
global._mongooseCache = cache;

export async function connectDB(): Promise<typeof mongoose> {
  if (cache.conn) {
    return cache.conn;
  }
  if (!cache.promise) {
    cache.promise = mongoose.connect(getMongoUri(), {
      bufferCommands: false,
    });
  }
  cache.conn = await cache.promise;
  return cache.conn;
}
