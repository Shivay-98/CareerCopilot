import { Schema, model, models, type Document, type Model, type Types } from 'mongoose';
import type { InterviewStatus, QuestionCategory, Evaluation } from '@/types/interview';

/**
 * Questions and evaluations are embedded directly in the interview document.
 *
 * Why embedded instead of a separate Questions collection?
 * 1. Questions are ONLY ever fetched as part of their parent interview —
 *    there is no use-case that queries questions across sessions.
 * 2. The total payload is bounded: max 10 questions × ~500 chars each ~= 5 KB,
 *    well within MongoDB's 16 MB document limit.
 * 3. Embedding eliminates a join ($lookup) on every single API call, keeping
 *    reads simple and fast.
 */

interface EvaluationSubdoc {
  score: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
}

interface QuestionSubdoc {
  text: string;
  category: QuestionCategory;
  answer: string | null;
  evaluation: EvaluationSubdoc | null;
  answeredAt: Date | null;
}

export interface InterviewDocument extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  resumeId: Types.ObjectId;
  company: string;
  role: string;
  status: InterviewStatus;
  questions: QuestionSubdoc[];
  overallScore: number | null;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
}

const evaluationSchema = new Schema<EvaluationSubdoc>(
  {
    score:        { type: Number, required: true, min: 0, max: 10 },
    feedback:     { type: String, required: true },
    strengths:    { type: [String], default: [] },
    improvements: { type: [String], default: [] },
  },
  { _id: false }   // subdoc — no need for a separate _id
);

const questionSchema = new Schema<QuestionSubdoc>(
  {
    text:       { type: String, required: true },
    category:   { type: String, enum: ['technical', 'behavioral', 'situational'], required: true },
    answer:     { type: String, default: null },
    evaluation: { type: evaluationSchema, default: null },
    answeredAt: { type: Date, default: null },
  },
  { _id: false }
);

const interviewSchema = new Schema<InterviewDocument>(
  {
    userId:       { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    resumeId:     { type: Schema.Types.ObjectId, ref: 'Resume', required: true },
    company:      { type: String, required: true, trim: true, maxlength: 120 },
    role:         { type: String, required: true, trim: true, maxlength: 120 },
    status:       { type: String, enum: ['in_progress', 'completed'], default: 'in_progress' },
    questions:    { type: [questionSchema], default: [] },
    overallScore: { type: Number, default: null },
    completedAt:  { type: Date, default: null },
  },
  { timestamps: true }
);

// The most common list query: all sessions for a user, newest first.
interviewSchema.index({ userId: 1, createdAt: -1 });

export const Interview: Model<InterviewDocument> =
  models.Interview ?? model<InterviewDocument>('Interview', interviewSchema);
