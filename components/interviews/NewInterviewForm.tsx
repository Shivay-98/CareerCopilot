'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createInterviewSchema, type CreateInterviewInput } from '@/lib/validators/interview';
import { apiCreateInterview } from '@/lib/api/interviews';
import { apiListResumes } from '@/lib/api/resumes';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import type { PublicResume } from '@/types/resume';

export function NewInterviewForm() {
  const router = useRouter();
  const [resumes, setResumes] = useState<PublicResume[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateInterviewInput>({ resolver: zodResolver(createInterviewSchema) });

  useEffect(() => {
    apiListResumes().then(setResumes).catch(() => {});
  }, []);

  async function onSubmit(values: CreateInterviewInput) {
    setServerError(null);
    try {
      const interview = await apiCreateInterview(values.company, values.role, values.resumeId);
      router.push(`/interviews/${interview.id}`);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : 'Failed to create interview. Please try again.'
      );
    }
  }

  const activeResume = resumes.find((r) => r.isActive);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <div className="space-y-1">
        <Label htmlFor="company">Target company</Label>
        <Input id="company" placeholder="e.g. Google" {...register('company')} />
        {errors.company && <p className="text-sm text-red-600">{errors.company.message}</p>}
      </div>

      <div className="space-y-1">
        <Label htmlFor="role">Role</Label>
        <Input id="role" placeholder="e.g. Software Engineer Intern" {...register('role')} />
        {errors.role && <p className="text-sm text-red-600">{errors.role.message}</p>}
      </div>

      <div className="space-y-1">
        <Label htmlFor="resumeId">Resume to use</Label>
        <select
          id="resumeId"
          {...register('resumeId')}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          {resumes.length === 0 && (
            <option value="">No resumes uploaded yet</option>
          )}
          {resumes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label ?? r.originalName} — v{r.version}
              {r.isActive ? ' (active)' : ''}
            </option>
          ))}
        </select>
        {activeResume && (
          <p className="text-xs text-slate-400">
            Defaulting to your active resume if none selected.
          </p>
        )}
        {resumes.length === 0 && (
          <p className="text-sm text-amber-600">
            Upload a resume first before starting an interview.
          </p>
        )}
      </div>

      {serverError && <p className="text-sm text-red-600">{serverError}</p>}

      <Button
        type="submit"
        disabled={isSubmitting || resumes.length === 0}
        className="w-full"
      >
        {isSubmitting
          ? 'Generating questions… (this takes a few seconds)'
          : 'Start interview'}
      </Button>
    </form>
  );
}
