import { v2 as cloudinary } from 'cloudinary';

/**
 * Cloudinary is configured once at module load time.
 * The SDK uses these credentials for every subsequent upload / delete call
 * in the same process without needing to pass them per-request.
 *
 * We use the v2 API (import { v2 as cloudinary }) because v1 is callback-
 * based and v2 supports Promises natively, which integrates cleanly with
 * async/await route handlers.
 */
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

cloudinary.config({
  cloud_name: requireEnv('CLOUDINARY_CLOUD_NAME'),
  api_key:    requireEnv('CLOUDINARY_API_KEY'),
  api_secret: requireEnv('CLOUDINARY_API_SECRET'),
  secure: true,   // always return https:// URLs
});

export { cloudinary };
