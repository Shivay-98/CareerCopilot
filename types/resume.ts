/**
 * The public shape of a resume record returned to the client.
 * extractedText is intentionally omitted from list responses
 * (it can be large) and included only on single-fetch.
 */
export interface PublicResume {
  id: string;
  userId: string;
  originalName: string;
  cloudinaryUrl: string;
  sizeBytes: number;
  version: number;
  label: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface PublicResumeWithText extends PublicResume {
  extractedText: string;
}
