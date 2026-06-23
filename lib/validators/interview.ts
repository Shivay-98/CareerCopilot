import { z } from 'zod';

export const createInterviewSchema = z.object({
  company: z.string().trim().min(1, 'Company is required').max(120, 'Company name is too long'),
  role:    z.string().trim().min(1, 'Role is required').max(120, 'Role name is too long'),
  // resumeId is optional: if not provided, the service will use the user's activeResumeId.
  resumeId: z.string().optional(),
});

export const submitAnswerSchema = z.object({
  questionIndex: z.number().int().min(0, 'Question index must be a non-negative integer'),
  answer: z
    .string()
    .trim()
    .min(10, 'Answer must be at least 10 characters')
    .max(4000, 'Answer must be 4000 characters or less'),
});

export type CreateInterviewInput = z.infer<typeof createInterviewSchema>;
export type SubmitAnswerInput = z.infer<typeof submitAnswerSchema>;
