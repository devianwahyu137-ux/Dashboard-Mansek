'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';

import { Button, buttonVariants } from '@/components/ui/button';
import { Input, Label, Textarea } from '@/components/ui/input';
import { StateBanner } from '@/components/ui/state-banner';
import type { SubmissionPointRuleSummary } from '@/features/employee/server';
import { resubmitRevisionAction, type SubmissionActionState } from '@/features/submissions/actions';
import { SubmissionPointPreview } from '@/features/submissions/components/submission-point-preview';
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
  minDate?: string;
  maxDate?: string;
  preferredLocale?: 'id-ID' | 'en-US';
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
  minDate,
  maxDate,
  preferredLocale = 'id-ID',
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

  const blockingReason = preview?.exceedsMaxQuantity
    ? `Nilai melebihi batas maksimal klaim (${pointRule?.max_claim_quantity}).`
    : preview?.insufficientMetric
      ? 'Lengkapi kolom metrik di atas sebelum mengirim ulang.'
      : preview && preview.points <= 0
        ? 'Estimasi poin minimal > 0 untuk dapat dikirim ulang.'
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
            placeholder={fieldMeta.titlePlaceholder}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="occurredAt">Tanggal Pencapaian (WIB)</Label>
          <Input
            id="occurredAt"
            name="occurredAt"
            type="date"
            min={minDate}
            max={maxDate}
            value={occurredAt}
            onChange={(event) => setOccurredAt(event.target.value)}
            required
          />
          {occurredAt ? (
            <p className="text-xs text-muted-foreground">
              {formatJakartaDateOnly(`${occurredAt}T12:00:00+07:00`, preferredLocale)}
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
              placeholder={fieldMeta.metricPlaceholder}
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
            Referensi Bukti Internal{' '}
            <span className="font-normal text-muted-foreground">
              {fieldMeta.evidenceRequired ? '(wajib)' : '(opsional)'}
            </span>
          </Label>
          <Input
            id="evidenceReference"
            name="evidenceReference"
            value={evidenceReference}
            onChange={(event) => setEvidenceReference(event.target.value)}
            maxLength={300}
            required={fieldMeta.evidenceRequired}
            placeholder="Nomor tiket baru / referensi klarifikasi non-rahasia"
          />
          <p className="text-xs text-muted-foreground">
            Isi nomor referensi atau keterangan internal tanpa data pribadi maupun nomor rekening
            nasabah.
          </p>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="description">
            Catatan Tambahan / Revisi{' '}
            <span className="font-normal text-muted-foreground">
              {fieldMeta.notesRequired ? '(wajib)' : '(opsional)'}
            </span>
          </Label>
          <Textarea
            id="description"
            name="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={4}
            maxLength={1600}
            required={fieldMeta.notesRequired}
            placeholder={fieldMeta.descriptionPlaceholder}
          />
        </div>

        {pointRule && preview ? (
          <SubmissionPointPreview
            title="Estimasi Poin Hasil Revisi"
            ruleName={pointRule.rule_name}
            basePoints={pointRule.base_points}
            maxPoints={pointRule.max_points}
            isPlaceholderDemo={pointRule.is_placeholder_demo}
            hasRule
            insufficientMetric={preview.insufficientMetric}
            exceedsMaxQuantity={preview.exceedsMaxQuantity}
            estimatedPoints={preview.points}
          />
        ) : null}
      </div>

      <div className="flex flex-col gap-3 border-t border-border/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          {blockingReason ?? 'Revisi siap dikirim ulang ke Reviewer.'}
        </p>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Link
            href={`/employee/submissions/${submissionId}`}
            className={buttonVariants({ variant: 'outline', size: 'lg' })}
          >
            Batal
          </Link>
          <Button type="submit" size="lg" disabled={pending || Boolean(blockingReason)}>
            {pending ? 'Mengirim Revisi...' : 'Kirim Ulang untuk Review'}
          </Button>
        </div>
      </div>
    </form>
  );
}
