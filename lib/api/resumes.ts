'use client';

import type { PublicResume, PublicResumeWithText } from '@/types/resume';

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

export async function apiListResumes(): Promise<PublicResume[]> {
  const res = await fetch('/api/resumes', { credentials: 'include' });
  return parseResponse<PublicResume[]>(res);
}

export async function apiGetResume(id: string): Promise<PublicResumeWithText> {
  const res = await fetch(`/api/resumes/${id}`, { credentials: 'include' });
  return parseResponse<PublicResumeWithText>(res);
}

export async function apiUploadResume(file: File, label?: string): Promise<PublicResume> {
  const form = new FormData();
  form.append('file', file);
  if (label) form.append('label', label);
  const res = await fetch('/api/resumes', {
    method: 'POST',
    credentials: 'include',
    body: form,
  });
  return parseResponse<PublicResume>(res);
}

export async function apiDeleteResume(id: string): Promise<void> {
  const res = await fetch(`/api/resumes/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  await parseResponse<{ deleted: boolean }>(res);
}

export async function apiActivateResume(id: string): Promise<PublicResume> {
  const res = await fetch(`/api/resumes/${id}/activate`, {
    method: 'PATCH',
    credentials: 'include',
  });
  return parseResponse<PublicResume>(res);
}
