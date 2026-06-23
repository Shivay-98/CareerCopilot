import { connectDB } from '@/lib/db';
import { Interview, type InterviewDocument } from '@/models/Interview';
import { Resume } from '@/models/Resume';
import { User } from '@/models/User';
import { generateQuestions, evaluateAnswer } from '@/lib/gemini/prompts';
import { NotFoundError, AppError } from '@/lib/errors';
import type { CreateInterviewInput, SubmitAnswerInput } from '@/lib/validators/interview';
import type {
  PublicInterview,
  PublicInterviewWithQuestions,
  PublicQuestion,
} from '@/types/interview';

// ─── Mappers ──────────────────────────────────────────────────────────────────

function mapQuestion(q: InterviewDocument['questions'][number], index: number): PublicQuestion {
  return {
    index,
    text:        q.text,
    category:    q.category,
    answer:      q.answer,
    evaluation:  q.evaluation,
    answeredAt:  q.answeredAt ? q.answeredAt.toISOString() : null,
  };
}

function mapInterview(doc: InterviewDocument): PublicInterview {
  const answeredCount = doc.questions.filter((q) => q.answer !== null).length;
  return {
    id:             doc._id.toString(),
    userId:         doc.userId.toString(),
    resumeId:       doc.resumeId.toString(),
    company:        doc.company,
    role:           doc.role,
    status:         doc.status,
    totalQuestions: doc.questions.length,
    answeredCount,
    overallScore:   doc.overallScore,
    createdAt:      doc.createdAt.toISOString(),
    completedAt:    doc.completedAt ? doc.completedAt.toISOString() : null,
  };
}

function mapInterviewWithQuestions(doc: InterviewDocument): PublicInterviewWithQuestions {
  return {
    ...mapInterview(doc),
    questions: doc.questions.map(mapQuestion),
  };
}

// ─── Create ───────────────────────────────────────────────────────────────────

export async function createInterview(
  userId: string,
  input: CreateInterviewInput
): Promise<PublicInterviewWithQuestions> {
  await connectDB();

  // Resolve which resume to use: explicit override > user's active resume.
  let resumeId = input.resumeId;
  if (!resumeId) {
    const user = await User.findById(userId).lean();
    resumeId = user?.activeResumeId?.toString();
  }

  if (!resumeId) {
    throw new AppError(
      'No resume found. Please upload a resume before starting an interview.',
      422,
      'NO_ACTIVE_RESUME'
    );
  }

  // Fetch resume WITH extractedText (excluded by default — see Resume model).
  const resume = await Resume.findOne({ _id: resumeId, userId }).select('+extractedText');
  if (!resume) throw new NotFoundError('Resume not found.');

  // Generate questions via Gemini. This is the one async-heavy step in the
  // create flow — on average ~2–4 s for gemini-1.5-flash. We don't store
  // the interview in MongoDB until questions are ready so we never have a
  // record with an empty questions array visible to the user.
  const generated = await generateQuestions(resume.extractedText, input.company, input.role);

  const interview = await Interview.create({
    userId,
    resumeId,
    company:   input.company,
    role:      input.role,
    questions: generated.map((q) => ({
      text:       q.text,
      category:   q.category,
      answer:     null,
      evaluation: null,
      answeredAt: null,
    })),
  });

  return mapInterviewWithQuestions(interview);
}

// ─── List ─────────────────────────────────────────────────────────────────────

export async function listInterviews(userId: string): Promise<PublicInterview[]> {
  await connectDB();
  const interviews = await Interview.find({ userId }).sort({ createdAt: -1 });
  return interviews.map(mapInterview);
}

// ─── Get one ──────────────────────────────────────────────────────────────────

export async function getInterview(
  userId: string,
  interviewId: string
): Promise<PublicInterviewWithQuestions> {
  await connectDB();
  const interview = await Interview.findOne({ _id: interviewId, userId });
  if (!interview) throw new NotFoundError('Interview session not found.');
  return mapInterviewWithQuestions(interview);
}

// ─── Submit answer ────────────────────────────────────────────────────────────

export async function submitAnswer(
  userId: string,
  interviewId: string,
  input: SubmitAnswerInput
): Promise<PublicQuestion> {
  await connectDB();

  const interview = await Interview.findOne({ _id: interviewId, userId });
  if (!interview) throw new NotFoundError('Interview session not found.');

  if (interview.status === 'completed') {
    throw new AppError('This interview session is already completed.', 422, 'SESSION_COMPLETED');
  }

  const question = interview.questions[input.questionIndex];
  if (!question) {
    throw new NotFoundError(`No question at index ${input.questionIndex}.`);
  }

  if (question.answer !== null) {
    throw new AppError(
      'This question has already been answered.',
      422,
      'ALREADY_ANSWERED'
    );
  }

  // Evaluate the answer via Gemini before persisting — if the AI call
  // fails, no partial state is saved to MongoDB.
  const evaluation = await evaluateAnswer(
    question.text,
    input.answer,
    interview.role,
    interview.company
  );

  // Use positional update via Mongoose to patch only the specific
  // subdocument rather than rewriting the entire questions array.
  question.answer     = input.answer;
  question.evaluation = evaluation;
  question.answeredAt = new Date();

  await interview.save();

  return mapQuestion(question, input.questionIndex);
}

// ─── Complete session ─────────────────────────────────────────────────────────

export async function completeInterview(
  userId: string,
  interviewId: string
): Promise<PublicInterviewWithQuestions> {
  await connectDB();

  const interview = await Interview.findOne({ _id: interviewId, userId });
  if (!interview) throw new NotFoundError('Interview session not found.');

  if (interview.status === 'completed') {
    // Idempotent — safe to call twice (e.g. network retry).
    return mapInterviewWithQuestions(interview);
  }

  const answered = interview.questions.filter((q) => q.evaluation !== null);
  if (answered.length === 0) {
    throw new AppError(
      'Answer at least one question before completing the session.',
      422,
      'NO_ANSWERS'
    );
  }

  // Overall score = mean of all evaluated question scores, rounded to 1dp.
  const total = answered.reduce((sum, q) => sum + (q.evaluation?.score ?? 0), 0);
  const overallScore = Math.round((total / answered.length) * 10) / 10;

  interview.status       = 'completed';
  interview.overallScore = overallScore;
  interview.completedAt  = new Date();
  await interview.save();

  return mapInterviewWithQuestions(interview);
}
