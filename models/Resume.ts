import { Schema, model, models, type Document, type Model, type Types } from 'mongoose';

export interface ResumeDocument extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  cloudinaryId: string;   // Cloudinary public_id — needed for deletion
  cloudinaryUrl: string;  // secure_url for display / download
  originalName: string;   // original filename the user uploaded
  sizeBytes: number;
  extractedText: string;  // full plain-text from pdf-parse; used by AI evaluation
  version: number;        // monotonically increasing per user (1, 2, 3…)
  label: string | null;   // optional user-supplied label e.g. "SWE intern v2"
  createdAt: Date;
  updatedAt: Date;
}

const resumeSchema = new Schema<ResumeDocument>(
  {
    userId:       { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    cloudinaryId: { type: String, required: true },
    cloudinaryUrl:{ type: String, required: true },
    originalName: { type: String, required: true, trim: true },
    sizeBytes:    { type: Number, required: true },
    // extractedText is fetched rarely (only when an interview or ATS scan
    // starts) so we exclude it from list queries by default to keep
    // responses lean. Callers opt in with .select('+extractedText').
    extractedText:{ type: String, required: true, select: false },
    version:      { type: Number, required: true },
    label:        { type: String, default: null, trim: true },
  },
  { timestamps: true }
);

// Compound index: sorting by version desc per user is the most common query
// (latest resume first), so we index userId + version together.
resumeSchema.index({ userId: 1, version: -1 });

export const Resume: Model<ResumeDocument> =
  models.Resume ?? model<ResumeDocument>('Resume', resumeSchema);
