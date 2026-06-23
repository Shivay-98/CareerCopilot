import { z } from 'zod';
import { ValidationError } from '@/lib/errors';

export const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_MIME_TYPES = ['application/pdf'];

/**
 * Validate an uploaded File object (from FormData) before we spend time
 * uploading to Cloudinary or parsing it.
 */
export function validateResumeFile(file: File): void {
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    throw new ValidationError('Only PDF files are accepted.');
  }
  if (file.size > MAX_RESUME_SIZE_BYTES) {
    throw new ValidationError('Resume must be smaller than 5 MB.');
  }
  if (file.size === 0) {
    throw new ValidationError('The uploaded file is empty.');
  }
}

export const labelSchema = z.object({
  label: z.string().trim().max(80, 'Label must be 80 characters or less').optional(),
});
