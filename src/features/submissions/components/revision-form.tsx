'use client';

import { ShieldCheck, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useActionState, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { StateBanner } from '@/components/ui/state-banner';
import type { SubmissionPointRuleSummary } from '@/features/employee/server';
import { resubmitRevisionAction, type SubmissionActionState } from '@/features/submissions/actions';
import { computeEstimatedPoints, getActivityFormFieldMeta } from '@/features/submissions/scoring';
import { formatJakartaDateOnly } from '@/lib/time/jakarta';

interface RevisionFormProps {
  submissionId: string;
  initialTitle: string;
  initialDescription: string;
  initialOccurredAtDate: string;
  initialDeclaredMetricValue: string;
  latestReviewerNote: string | null;
  categoryCode?: string | null;
  categoryName?: string | null;
  requiresAttachment?: boolean;
  pointRule?: SubmissionPointRuleSummary | null;
}

export function RevisionForm({
  submissionId,
  initialTitle,
  initialDescription,
  initialOccurredAtDate,
  initialDeclaredMetricValue,
  latestReviewerNote,
  categoryCode,
  categoryName,
  requiresAttachment = false,
  pointRule = null,
}: RevisionFormProps) {
  const [state, formAction, pending] = useActionState<SubmissionActionState, FormData>(
    resubmitRevisionAction,
    { ok: true },
  );

  const existingEvidenceMatch = /\n*Referensi Bukti:\s*([^\n]+)\s*$/i.exec(initialDescription);
  const cleanedInitialDescription = existingEvidenceMatch
    ? initialDescription.slice(0, existingEvidenceMatch.index).trim()
    : initialDescription;

  const [title, setTitle] = useState(initialTitle);
  const [occurredAt, setOccurredAt] = useState(initialOccurredAtDate);
  const [declaredMetricValue, setDeclaredMetricValue] = useState(initialDeclaredMetricValue);
  const [evidenceReference, setEvidenceReference] = useState(
    existingEvidenceMatch?.[1]?.trim() ?? '',
  );
  const [description, setDescription] = useState(cleanedInitialDescription);

  const fieldMeta = getActivityFormFieldMeta({
    categoryCode,
    categoryName,
    requiresAttachment,
    rule: pointRule,
  });

  const numericMetric = declaredMetricValue.trim() === '' ? null : Number(declaredMetricValue);
  const preview = pointRule
    ? computeEstimatedPoints(
        {
          base_points: pointRule.base_points,
          max_points: pointRule.max_points,
          scoring_mode: pointRule.scoring_mode,
          rule_type: pointRule.rule_type,
          rounding_mode: pointRule.rounding_mode,
          max_claim_quantity: pointRule.max_claim_quantity,
          rule_config: pointRule.rule_config,
        },
        fieldMeta.needsMetricInput ? numericMetric : null,
      )
    : null;

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="submissionId" value={submissionId} />
      {!fieldMeta.needsMetricInput ? (
        <input type="hidden" name="declaredMetricValue" value={initialDeclaredMetricValue} />
      ) : null}

      {latestReviewerNote ? (
        <StateBanner
          tone="warning"
          title="Catatan Perbaikan dari Reviewer"
          description={latestReviewerNote}
        />
      ) : null}

      {state.error ? <StateBanner tone="error" description={state.error} /> : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="title">Judul Pencapaian</Label>
          <Input
            id="title"
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            minLength={3}
            maxLength={160}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="occurredAt">Tanggal Pencapaian (WIB)</Label>
          <Input
            id="occurredAt"
            name="occurredAt"
            type="date"
            value={occurredAt}
            onChange={(event) => setOccurredAt(event.target.value)}
            required
          />
          {occurredAt ? (
            <p className="text-xs text-muted-foreground">
              {formatJakartaDateOnly(`${occurredAt}T12:00:00+07:00`)}
            </p>
          ) : null}
        </div>

        {fieldMeta.needsMetricInput ? (
          <div className="space-y-1.5">
            <Label htmlFor="declaredMetricValue">{fieldMeta.metricLabel}</Label>
            <Input
              id="declaredMetricValue"
              name="declaredMetricValue"
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              value={declaredMetricValue}
              onChange={(event) => setDeclaredMetricValue(event.target.value)}
              aria-invalid={Boolean(preview?.exceedsMaxQuantity)}
              required
            />
            {preview?.exceedsMaxQuantity ? (
              <p className="text-xs text-destructive" role="alert">
                Nilai melebihi batas maksimal klaim ({pointRule?.max_claim_quantity}).
              </p>
            ) : null}
          </div>
        ) : null}

        <div className={fieldMeta.needsMetricInput ? 'space-y-1.5' : 'space-y-1.5 sm:col-span-2'}>
          <Label htmlFor="evidenceReference">
            Referensi Bukti Tambahan{' '}
            <span className="font-normal text-muted-foreground">(opsional)</span>
          </Label>
          <Input
            id="evidenceReference"
            name="evidenceReference"
            value={evidenceReference}
            onChange={(event) => setEvidenceReference(event.target.value)}
            maxLength={300}
            placeholder="Nomor tiket baru / referensi klarifikasi internal"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="description">Deskripsi Revisi</Label>
          <Textarea
            id="description"
            name="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={5}
            maxLength={1600}
            placeholder={fieldMeta.descriptionPlaceholder}
          />
        </div>

        {pointRule && preview ? (
          <div className="rounded-xl border border-brand-gold/40 bg-accent/65 px-5 py-4 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-accent-foreground">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Estimasi Poin Hasil Revisi</span>
              </p>
              {pointRule.is_placeholder_demo ? (
                <Badge variant="gold">Aturan Demo Sintetis</Badge>
              ) : null}
            </div>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {preview.insufficientMetric ? 'Estimasi menunggu nilai' : `${preview.points} poin`}
            </p>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-foreground">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" />
              <span>Poin akan masuk ke klasemen setelah pengajuan disetujui.</span>
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-border/80 pt-5 sm:flex-row sm:justify-end">
        <Link
          href={`/employee/submissions/${submissionId}`}
          className={buttonVariants({ variant: 'outline', size: 'lg' })}
        >
          Batal
        </Link>
        <Button
          type="submit"
          size="lg"
          disabled={
            pending || Boolean(preview?.exceedsMaxQuantity) || Boolean(preview?.insufficientMetric)
          }
        >
          {pending ? 'Mengirim Revisi...' : 'Kirim Ulang untuk Review'}
        </Button>
      </div>
    </form>
  );
}
