'use client';

import type {
  PublicInterview,
  PublicInterviewWithQuestions,
  PublicQuestion,
} from '@/types/interview';

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

async function parseResponse<T>(res: Response): Promise<T> {
  const body = (await res.json()) as ApiEnvelope<T>;
  if (!res.ok || !body.success || body.data === undefined) {
    throw new Error(body.error?.message ?? 'Something went wrong');
  }
  return body.data;
}

export async function apiCreateInterview(
  company: string,
  role: string,
  resumeId?: string
): Promise<PublicInterviewWithQuestions> {
  const res = await fetch('/api/interviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ company, role, resumeId }),
  });
  return parseResponse<PublicInterviewWithQuestions>(res);
}

export async function apiListInterviews(): Promise<PublicInterview[]> {
  const res = await fetch('/api/interviews', { credentials: 'include' });
  return parseResponse<PublicInterview[]>(res);
}

export async function apiGetInterview(id: string): Promise<PublicInterviewWithQuestions> {
  const res = await fetch(`/api/interviews/${id}`, { credentials: 'include' });
  return parseResponse<PublicInterviewWithQuestions>(res);
}

export async function apiSubmitAnswer(
  interviewId: string,
  questionIndex: number,
  answer: string
): Promise<PublicQuestion> {
  const res = await fetch(`/api/interviews/${interviewId}/answer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ questionIndex, answer }),
  });
  return parseResponse<PublicQuestion>(res);
}

export async function apiCompleteInterview(
  interviewId: string
): Promise<PublicInterviewWithQuestions> {
  const res = await fetch(`/api/interviews/${interviewId}/complete`, {
    method: 'POST',
    credentials: 'include',
  });
  return parseResponse<PublicInterviewWithQuestions>(res);
}
