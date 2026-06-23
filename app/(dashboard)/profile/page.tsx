'use client';

import { useEffect, useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import {
  updateProfileSchema,
  changePasswordSchema,
  type UpdateProfileInput,
  type ChangePasswordInput,
} from '@/lib/validators/profile';

async function patchUser(body: Record<string, unknown>) {
  const res = await fetch('/api/users/me', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body),
  });
  const data = await res.json() as { success: boolean; error?: { message: string } };
  if (!res.ok || !data.success) throw new Error(data.error?.message ?? 'Update failed');
  return data;
}

// ─── Profile form ─────────────────────────────────────────────────────────────
function ProfileForm({ initialName, initialCompanies }: { initialName: string; initialCompanies: string[] }) {
  const [saved, setSaved] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const { register, handleSubmit, control, formState: { errors, isSubmitting } } =
    useForm<UpdateProfileInput>({
      resolver: zodResolver(updateProfileSchema),
      defaultValues: { name: initialName, targetCompanies: initialCompanies },
    });

  const { fields, append, remove } = useFieldArray({ control, name: 'targetCompanies' as never });

  async function onSubmit(values: UpdateProfileInput) {
    setServerError(null);
    setSaved(false);
    try {
      await patchUser({ name: values.name, targetCompanies: values.targetCompanies });
      setSaved(true);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Failed to save');
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <div className="space-y-1">
        <Label htmlFor="name">Full name</Label>
        <Input id="name" {...register('name')} />
        {errors.name && <p className="text-sm text-red-600">{errors.name.message}</p>}
      </div>

      <div className="space-y-2">
        <Label>Target companies</Label>
        <div className="space-y-2">
          {fields.map((field, i) => (
            <div key={field.id} className="flex gap-2">
              <Input
                {...register(`targetCompanies.${i}` as const)}
                placeholder="e.g. Google"
              />
              <Button type="button" variant="secondary" onClick={() => remove(i)} className="shrink-0 px-3">
                ✕
              </Button>
            </div>
          ))}
        </div>
        {(fields.length < 20) && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => append('')}
            className="text-xs"
          >
            + Add company
          </Button>
        )}
      </div>

      {serverError && <p className="text-sm text-red-600">{serverError}</p>}
      {saved && <p className="text-sm text-green-600">Profile saved.</p>}

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Saving…' : 'Save profile'}
      </Button>
    </form>
  );
}

// ─── Password form ────────────────────────────────────────────────────────────
function PasswordForm() {
  const [saved, setSaved] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } =
    useForm<ChangePasswordInput>({ resolver: zodResolver(changePasswordSchema) });

  async function onSubmit(values: ChangePasswordInput) {
    setServerError(null);
    setSaved(false);
    try {
      await patchUser({
        currentPassword: values.currentPassword,
        newPassword:     values.newPassword,
        confirmPassword: values.confirmPassword,
      });
      setSaved(true);
      reset();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Failed to change password');
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="space-y-1">
        <Label htmlFor="currentPassword">Current password</Label>
        <Input id="currentPassword" type="password" autoComplete="current-password" {...register('currentPassword')} />
        {errors.currentPassword && <p className="text-sm text-red-600">{errors.currentPassword.message}</p>}
      </div>
      <div className="space-y-1">
        <Label htmlFor="newPassword">New password</Label>
        <Input id="newPassword" type="password" autoComplete="new-password" {...register('newPassword')} />
        {errors.newPassword && <p className="text-sm text-red-600">{errors.newPassword.message}</p>}
      </div>
      <div className="space-y-1">
        <Label htmlFor="confirmPassword">Confirm new password</Label>
        <Input id="confirmPassword" type="password" autoComplete="new-password" {...register('confirmPassword')} />
        {errors.confirmPassword && <p className="text-sm text-red-600">{errors.confirmPassword.message}</p>}
      </div>
      {serverError && <p className="text-sm text-red-600">{serverError}</p>}
      {saved && <p className="text-sm text-green-600">Password changed.</p>}
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Changing…' : 'Change password'}
      </Button>
    </form>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function ProfilePage() {
  const { user } = useAuth();
  const [companies, setCompanies] = useState<string[]>([]);

  useEffect(() => {
    if (!user) return;
    fetch('/api/auth/me', { credentials: 'include' })
      .then((r) => r.json())
      .then((body: { data?: { targetCompanies?: string[] } }) => {
        setCompanies(body.data?.targetCompanies ?? []);
      })
      .catch(() => {});
  }, [user]);

  if (!user) return null;

  return (
    <div className="mx-auto max-w-lg px-4 py-10 space-y-10">
      <h1 className="text-2xl font-semibold text-slate-900">Profile</h1>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="mb-5 text-base font-medium text-slate-800">Personal info</h2>
        <ProfileForm initialName={user.name} initialCompanies={companies} />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="mb-5 text-base font-medium text-slate-800">Change password</h2>
        <PasswordForm />
      </section>
    </div>
  );
}
