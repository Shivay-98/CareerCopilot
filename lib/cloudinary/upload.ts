import { cloudinary } from './client';

export interface UploadedFile {
  publicId: string;
  secureUrl: string;
  bytes: number;
}

/**
 * Upload a raw PDF buffer to Cloudinary.
 *
 * We use `upload_stream` (piped from a Buffer) rather than the file-path
 * variant because Next.js App Router gives us a ReadableStream / ArrayBuffer
 * from `request.formData()` — there is no local temp file path to hand over.
 *
 * Files land in the `resumes/<userId>` folder so the Cloudinary media
 * library stays organised and access-control rules can be scoped per folder
 * if needed later.
 */
export async function uploadResumeToCloudinary(
  buffer: Buffer,
  userId: string,
  originalName: string
): Promise<UploadedFile> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `resumes/${userId}`,
        resource_type: 'raw',        // PDFs are not images; use 'raw' type
        public_id: `${Date.now()}_${originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
        overwrite: false,
        use_filename: false,
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error('Cloudinary upload failed with no result'));
          return;
        }
        resolve({
          publicId: result.public_id,
          secureUrl: result.secure_url,
          bytes: result.bytes,
        });
      }
    );
    stream.end(buffer);
  });
}

/**
 * Delete a file from Cloudinary by its public_id.
 * Called when a resume is deleted — we must clean up Cloudinary storage
 * too, otherwise orphaned files accumulate and inflate the bill.
 */
export async function deleteFromCloudinary(publicId: string): Promise<void> {
  await cloudinary.uploader.destroy(publicId, { resource_type: 'raw' });
}
