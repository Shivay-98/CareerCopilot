import { connectDB } from '@/lib/db';
import { Resume } from '@/models/Resume';
import { User } from '@/models/User';
import { uploadResumeToCloudinary, deleteFromCloudinary } from '@/lib/cloudinary/upload';
import { extractTextFromPdf } from '@/lib/pdf/extractText';
import { validateResumeFile } from '@/lib/validators/resume';
import { NotFoundError, AppError } from '@/lib/errors';
import type { PublicResume, PublicResumeWithText } from '@/types/resume';
import type { ResumeDocument } from '@/models/Resume';

const MAX_RESUMES_PER_USER = 10;

function toPublicResume(doc: ResumeDocument, activeResumeId: string | null): PublicResume {
  return {
    id:           doc._id.toString(),
    userId:       doc.userId.toString(),
    originalName: doc.originalName,
    cloudinaryUrl:doc.cloudinaryUrl,
    sizeBytes:    doc.sizeBytes,
    version:      doc.version,
    label:        doc.label,
    isActive:     activeResumeId === doc._id.toString(),
    createdAt:    doc.createdAt.toISOString(),
  };
}

// ─── Upload ──────────────────────────────────────────────────────────────────

export async function uploadResume(
  userId: string,
  file: File,
  label?: string
): Promise<PublicResume> {
  // 1. Validate before spending any bandwidth
  validateResumeFile(file);

  await connectDB();

  // 2. Enforce per-user resume cap so storage costs stay bounded
  const existingCount = await Resume.countDocuments({ userId });
  if (existingCount >= MAX_RESUMES_PER_USER) {
    throw new AppError(
      `You can store up to ${MAX_RESUMES_PER_USER} resumes. Please delete an old one first.`,
      422,
      'RESUME_LIMIT_REACHED'
    );
  }

  // 3. Convert the browser File → Node Buffer for pdf-parse and Cloudinary
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // 4. Extract text first — fail fast if the PDF is unreadable, before
  //    we waste a Cloudinary upload call on a file we can't use later.
  const extractedText = await extractTextFromPdf(buffer);

  // 5. Upload to Cloudinary
  const uploaded = await uploadResumeToCloudinary(buffer, userId, file.name);

  // 6. Determine the next version number for this user
  const latest = await Resume.findOne({ userId }).sort({ version: -1 }).lean();
  const nextVersion = latest ? latest.version + 1 : 1;

  // 7. Persist metadata to MongoDB
  const resume = await Resume.create({
    userId,
    cloudinaryId:  uploaded.publicId,
    cloudinaryUrl: uploaded.secureUrl,
    originalName:  file.name,
    sizeBytes:     uploaded.bytes,
    extractedText,
    version:       nextVersion,
    label:         label ?? null,
  });

  // 8. Auto-activate the first resume a user uploads — reduces friction
  //    for new users who don't know they need to "set active".
  const user = await User.findById(userId);
  const activeResumeId = user?.activeResumeId?.toString() ?? null;
  if (!activeResumeId) {
    await User.findByIdAndUpdate(userId, { activeResumeId: resume._id });
    return toPublicResume(resume, resume._id.toString());
  }

  return toPublicResume(resume, activeResumeId);
}

// ─── List ────────────────────────────────────────────────────────────────────

export async function listResumes(userId: string): Promise<PublicResume[]> {
  await connectDB();

  const [resumes, user] = await Promise.all([
    Resume.find({ userId }).sort({ version: -1 }),
    User.findById(userId).lean(),
  ]);

  const activeResumeId = user?.activeResumeId?.toString() ?? null;
  return resumes.map((r) => toPublicResume(r, activeResumeId));
}

// ─── Get one (includes extractedText) ────────────────────────────────────────

export async function getResume(
  userId: string,
  resumeId: string
): Promise<PublicResumeWithText> {
  await connectDB();

  const [resume, user] = await Promise.all([
    Resume.findOne({ _id: resumeId, userId }).select('+extractedText'),
    User.findById(userId).lean(),
  ]);

  if (!resume) throw new NotFoundError('Resume not found.');

  const activeResumeId = user?.activeResumeId?.toString() ?? null;
  return {
    ...toPublicResume(resume, activeResumeId),
    extractedText: resume.extractedText,
  };
}

// ─── Delete ──────────────────────────────────────────────────────────────────

export async function deleteResume(userId: string, resumeId: string): Promise<void> {
  await connectDB();

  const resume = await Resume.findOne({ _id: resumeId, userId });
  if (!resume) throw new NotFoundError('Resume not found.');

  // Delete from Cloudinary first. If this fails, we keep the DB record so
  // the user can retry — leaving an orphaned Cloudinary file is cheaper
  // than leaving a DB record that points to nothing.
  await deleteFromCloudinary(resume.cloudinaryId);
  await resume.deleteOne();

  // If the deleted resume was active, clear the user's activeResumeId so
  // they're not left pointing at a ghost.
  const user = await User.findById(userId);
  if (user?.activeResumeId?.toString() === resumeId) {
    // Promote the most recent remaining resume, if any
    const next = await Resume.findOne({ userId }).sort({ version: -1 });
    await User.findByIdAndUpdate(userId, { activeResumeId: next?._id ?? null });
  }
}

// ─── Activate ────────────────────────────────────────────────────────────────

export async function activateResume(
  userId: string,
  resumeId: string
): Promise<PublicResume> {
  await connectDB();

  const resume = await Resume.findOne({ _id: resumeId, userId });
  if (!resume) throw new NotFoundError('Resume not found.');

  await User.findByIdAndUpdate(userId, { activeResumeId: resume._id });
  return toPublicResume(resume, resume._id.toString());
}
