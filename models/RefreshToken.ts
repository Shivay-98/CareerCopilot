import { Schema, model, models, type Document, type Model, type Types } from 'mongoose';

export interface RefreshTokenDocument extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
  revoked: boolean;
  createdAt: Date;
}

const refreshTokenSchema = new Schema<RefreshTokenDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // We never store the raw refresh token — only a SHA-256 hash of it —
    // so that a database read/leak alone can't be used to impersonate a
    // session (see services/authService.ts -> hashToken).
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revoked: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// TTL index: MongoDB automatically deletes documents once expiresAt has
// passed, so revoked/expired sessions don't accumulate forever.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken: Model<RefreshTokenDocument> =
  models.RefreshToken ?? model<RefreshTokenDocument>('RefreshToken', refreshTokenSchema);
