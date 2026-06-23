'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { apiUploadResume } from '@/lib/api/resumes';
import type { PublicResume } from '@/types/resume';

const MAX_MB = 5;

interface ResumeUploadFormProps {
  onUploaded: (resume: PublicResume) => void;
}

export function ResumeUploadForm({ onUploaded }: ResumeUploadFormProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [label, setLabel] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleFile(file: File) {
    setError(null);
    if (file.type !== 'application/pdf') {
      setError('Only PDF files are accepted.');
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`File must be smaller than ${MAX_MB} MB.`);
      return;
    }
    setSelectedFile(file);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  async function onSubmit() {
    if (!selectedFile) return;
    setUploading(true);
    setError(null);
    try {
      const resume = await apiUploadResume(selectedFile, label || undefined);
      onUploaded(resume);
      setSelectedFile(null);
      setLabel('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`cursor-pointer rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors ${
          dragging ? 'border-slate-900 bg-slate-50' : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        <p className="text-sm text-slate-600">
          {selectedFile ? (
            <span className="font-medium text-slate-900">{selectedFile.name}</span>
          ) : (
            <>Drag &amp; drop your PDF here, or <span className="underline">click to browse</span></>
          )}
        </p>
        <p className="mt-1 text-xs text-slate-400">PDF only · max {MAX_MB} MB</p>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
        />
      </div>

      {/* Optional label */}
      <div className="space-y-1">
        <Label htmlFor="resume-label">Label <span className="text-slate-400">(optional)</span></Label>
        <Input
          id="resume-label"
          placeholder="e.g. SWE intern v2"
          value={label}
          maxLength={80}
          onChange={(e) => setLabel(e.target.value)}
        />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <Button
        onClick={onSubmit}
        disabled={!selectedFile || uploading}
        className="w-full"
      >
        {uploading ? 'Uploading & extracting text…' : 'Upload resume'}
      </Button>
    </div>
  );
}
