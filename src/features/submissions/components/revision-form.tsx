'use client';

import { AlertCircle, RotateCcw } from 'lucide-react';
import { useActionState, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { resubmitRevisionAction, type SubmissionActionState } from '@/features/submissions/actions';

interface RevisionFormProps {
  submissionId: string;
  initialTitle: string;
  initialDescription: string;
  initialOccurredAtDate: string;
  initialDeclaredMetricValue: string;
  latestReviewerNote: string | null;
}

export function RevisionForm({
  submissionId,
  initialTitle,
  initialDescription,
  initialOccurredAtDate,
  initialDeclaredMetricValue,
  latestReviewerNote,
}: RevisionFormProps) {
  const [state, formAction, pending] = useActionState<SubmissionActionState, FormData>(
    resubmitRevisionAction,
    { ok: true },
  );

  const [title, setTitle] = useState(initialTitle);
  const [occurredAt, setOccurredAt] = useState(initialOccurredAtDate);
  const [declaredMetricValue, setDeclaredMetricValue] = useState(initialDeclaredMetricValue);
  const [description, setDescription] = useState(initialDescription);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="submissionId" value={submissionId} />

      {latestReviewerNote ? (
        <div className="flex items-start gap-2.5 rounded-md border border-brand-gold/40 bg-accent px-4 py-3 text-sm">
          <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-accent-foreground" />
          <div>
            <p className="font-semibold text-accent-foreground">Catatan Reviewer</p>
            <p className="mt-1 text-muted-foreground">{latestReviewerNote}</p>
          </div>
        </div>
      ) : null}

      {state.error ? (
        <div
          className="flex items-start gap-2.5 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="title">Judul pencapaian</Label>
          <Input
            id="title"
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            minLength={3}
            maxLength={160}
            className="h-11"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="occurredAt">Tanggal pencapaian (WIB)</Label>
          <Input
            id="occurredAt"
            name="occurredAt"
            type="date"
            value={occurredAt}
            onChange={(event) => setOccurredAt(event.target.value)}
            className="h-11"
            required
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="declaredMetricValue">
            Kuantitas / Nilai Pencapaian{' '}
            <span className="text-muted-foreground font-normal">(opsional)</span>
          </Label>
          <Input
            id="declaredMetricValue"
            name="declaredMetricValue"
            type="number"
            min="0"
            step="0.01"
            value={declaredMetricValue}
            onChange={(event) => setDeclaredMetricValue(event.target.value)}
            className="h-11"
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="description">Deskripsi revisi</Label>
          <textarea
            id="description"
            name="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={5}
            maxLength={2000}
            className="w-full rounded-md border border-input bg-card px-3 py-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => window.history.back()}
        >
          Batal
        </Button>
        <Button type="submit" className="min-h-11" disabled={pending}>
          {pending ? 'Mengirim Revisi...' : 'Kirim Ulang untuk Review'}
        </Button>
      </div>
    </form>
  );
}
