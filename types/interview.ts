export type InterviewStatus = 'in_progress' | 'completed';
export type QuestionCategory = 'technical' | 'behavioral' | 'situational';

export interface Evaluation {
  score: number;        // 0–10
  feedback: string;     // overall paragraph
  strengths: string[];  // what the answer did well
  improvements: string[]; // specific things to improve
}

export interface PublicQuestion {
  index: number;        // 0-based position in the session
  text: string;
  category: QuestionCategory;
  answer: string | null;
  evaluation: Evaluation | null;
  answeredAt: string | null;
}

export interface PublicInterview {
  id: string;
  userId: string;
  resumeId: string;
  company: string;
  role: string;
  status: InterviewStatus;
  totalQuestions: number;
  answeredCount: number;
  overallScore: number | null;
  createdAt: string;
  completedAt: string | null;
}

export interface PublicInterviewWithQuestions extends PublicInterview {
  questions: PublicQuestion[];
}
