import { Schema, model, models, type Document, type Model, type Types } from 'mongoose';
import type { UserRole } from '@/types/auth';

export interface UserDocument extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  targetCompanies: string[];
  activeResumeId: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    // select: false keeps the hash out of normal queries by default —
    // callers must explicitly opt in with .select('+passwordHash')
    // (see authService.loginUser), which makes accidental leaks via a
    // stray `User.find()` much harder.
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['student', 'admin'], default: 'student' },
    targetCompanies: { type: [String], default: [] },
    activeResumeId: { type: Schema.Types.ObjectId, ref: 'Resume', default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        // TypeScript strict mode requires delete targets to be optional.
        // Casting to a loose record type is the idiomatic fix for Mongoose
        // toJSON transforms where `ret` is typed as the full document shape.
        const record = ret as Record<string, unknown>;
        delete record.passwordHash;
        delete record.__v;
        return record;
      },
    },
  }
);

// Avoid Next.js dev hot-reload re-registering the same model and throwing
// "OverwriteModelError".
export const User: Model<UserDocument> = models.User ?? model<UserDocument>('User', userSchema);
