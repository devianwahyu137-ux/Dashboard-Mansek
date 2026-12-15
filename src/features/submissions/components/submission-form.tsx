'use client';

import { CalendarClock, Info, ShieldCheck, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useActionState, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { StateBanner } from '@/components/ui/state-banner';
import type { ActivityOption, CampaignRow } from '@/features/employee/server';
import { createSubmissionAction, type SubmissionActionState } from '@/features/submissions/actions';
import { computeEstimatedPoints, getActivityFormFieldMeta } from '@/features/submissions/scoring';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';
import { cn } from '@/lib/utils';

interface SubmissionFormProps {
  campaigns: CampaignRow[];
  activities: ActivityOption[];
  initialCampaignId?: string;
  initialCategoryId?: string;
  initialIdempotencyKey: string;
  defaultOccurredAt?: string;
}

function getCategoryFromActivity(activity: ActivityOption | undefined) {
  if (!activity) return null;
  return Array.isArray(activity.categories) ? activity.categories[0] : activity.categories;
}

function getAutoTitleForActivity(activity: ActivityOption | undefined, dateStr: string): string {
  if (!activity) return '';
  const suffix = dateStr ? ` (${dateStr})` : '';
  return `${activity.name.replace(/\s*\(Demo\)$/i, '')}${suffix}`.slice(0, 160);
}

export function SubmissionForm({
  campaigns,
  activities,
  initialCampaignId,
  initialCategoryId,
  initialIdempotencyKey,
  defaultOccurredAt = '',
}: SubmissionFormProps) {
  const [state, formAction, pending] = useActionState<SubmissionActionState, FormData>(
    createSubmissionAction,
    { ok: true },
  );

  const defaultCampaignId =
    campaigns.find((c) => c.id === initialCampaignId)?.id ?? campaigns[0]?.id ?? '';

  const initialActivities = activities.filter((item) => item.campaign_id === defaultCampaignId);
  const defaultActivity =
    (initialCategoryId
      ? initialActivities.find((item) => item.category_id === initialCategoryId)
      : undefined) ?? initialActivities[0];
  const initialRule = defaultActivity?.point_rules?.[0];
  const initialCategory = getCategoryFromActivity(defaultActivity);
  const initialMeta = getActivityFormFieldMeta({
    categoryCode: initialCategory?.code,
    categoryName: initialCategory?.name,
    requiresAttachment: defaultActivity?.requires_attachment,
    rule: initialRule,
  });

  const [campaignId, setCampaignId] = useState(defaultCampaignId);
  const [categoryId, setCategoryId] = useState(
    defaultActivity?.category_id ?? initialCategoryId ?? '',
  );
  const [activityId, setActivityId] = useState(defaultActivity?.id ?? '');
  const [title, setTitle] = useState(() =>
    initialMeta.canAutoTitle ? getAutoTitleForActivity(defaultActivity, defaultOccurredAt) : '',
  );
  const [titleCustomized, setTitleCustomized] = useState(false);
  const [occurredAt, setOccurredAt] = useState(defaultOccurredAt);
  const [declaredMetricValue, setDeclaredMetricValue] = useState('');
  const [description, setDescription] = useState('');
  const [evidenceReference, setEvidenceReference] = useState('');

  const selectedCampaign = campaigns.find((c) => c.id === campaignId);
  const campaignActivities = activities.filter((item) => item.campaign_id === campaignId);

  const categoryChoices = Array.from(
    campaignActivities.reduce((map, act) => {
      const cat = getCategoryFromActivity(act);
      if (cat && !map.has(cat.id)) {
        map.set(cat.id, { id: cat.id, name: cat.name, code: cat.code });
      }
      return map;
    }, new Map<string, { id: string; name: string; code?: string }>()),
  ).map(([, value]) => value);

  const activitiesInCategory = categoryId
    ? campaignActivities.filter((item) => item.category_id === categoryId)
    : campaignActivities;
  const selectedActivity =
    activitiesInCategory.find((item) => item.id === activityId) ??
    campaignActivities.find((item) => item.id === activityId);
  const selectedCategory = getCategoryFromActivity(selectedActivity);
  const selectedRule = selectedActivity?.point_rules?.[0];

  const fieldMeta = getActivityFormFieldMeta({
    categoryCode: selectedCategory?.code,
    categoryName: selectedCategory?.name,
    requiresAttachment: selectedActivity?.requires_attachment,
    rule: selectedRule,
  });

  function applyActivitySelection(nextActivity: ActivityOption | undefined, nextDate = occurredAt) {
    setActivityId(nextActivity?.id ?? '');
    if (nextActivity) {
      setCategoryId(nextActivity.category_id);
    }
    const nextCat = getCategoryFromActivity(nextActivity);
    const nextRule = nextActivity?.point_rules?.[0];
    const nextMeta = getActivityFormFieldMeta({
      categoryCode: nextCat?.code,
      categoryName: nextCat?.name,
      requiresAttachment: nextActivity?.requires_attachment,
      rule: nextRule,
    });
    if (!nextMeta.needsMetricInput) {
      setDeclaredMetricValue('');
    }
    if (!titleCustomized) {
      setTitle(nextMeta.canAutoTitle ? getAutoTitleForActivity(nextActivity, nextDate) : '');
    }
  }

  const numericMetric = declaredMetricValue.trim() === '' ? null : Number(declaredMetricValue);
  const preview = computeEstimatedPoints(
    selectedRule
      ? {
          base_points: selectedRule.base_points,
          max_points: selectedRule.max_points,
          scoring_mode: selectedRule.scoring_mode,
          rule_type: selectedRule.rule_type,
          rounding_mode: selectedRule.rounding_mode,
          max_claim_quantity: selectedRule.max_claim_quantity,
          rule_config: selectedRule.rule_config,
        }
      : null,
    fieldMeta.needsMetricInput ? numericMetric : null,
  );

  const canSubmit =
    !pending &&
    Boolean(campaignId) &&
    Boolean(activityId) &&
    Boolean(selectedRule?.id) &&
    !preview.exceedsMaxQuantity &&
    !preview.insufficientMetric;

  return (
    <form action={formAction} className="space-y-6" aria-describedby="submission-guidance">
      <input type="hidden" name="idempotencyKey" value={initialIdempotencyKey} />
      <input type="hidden" name="pointRuleId" value={selectedRule?.id ?? ''} />
      {!fieldMeta.needsMetricInput ? (
        <input type="hidden" name="declaredMetricValue" value="" />
      ) : null}

      {state.error ? <StateBanner tone="error" description={state.error} /> : null}

      {/* Preselected Single Campaign Summary OR Selector when Multiple */}
      {campaigns.length === 1 && selectedCampaign ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-elevated/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <input type="hidden" name="campaignId" value={selectedCampaign.id} />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Kompetisi Aktif Terpilih
            </p>
            <p className="truncate text-sm font-semibold text-foreground">
              {selectedCampaign.title}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
            <CalendarClock className="h-3.5 w-3.5 text-brand-gold" aria-hidden="true" />
            <span>Batas: {formatJakartaDateTime(selectedCampaign.submission_deadline_at)}</span>
          </span>
        </div>
      ) : (
        <div className="space-y-1.5">
          <Label htmlFor="campaignId">1. Kompetisi Aktif</Label>
          <Select
            id="campaignId"
            name="campaignId"
            value={campaignId}
            onChange={(event) => {
              const nextCampaignId = event.target.value;
              setCampaignId(nextCampaignId);
              const firstActivity = activities.find((item) => item.campaign_id === nextCampaignId);
              applyActivitySelection(firstActivity);
            }}
            required
          >
            <option value="" disabled>
              Pilih kompetisi aktif
            </option>
            {campaigns.map((campaign) => (
              <option key={campaign.id} value={campaign.id}>
                {campaign.title}
              </option>
            ))}
          </Select>
          {selectedCampaign ? (
            <p className="text-xs text-muted-foreground">
              Batas pengajuan: {formatJakartaDateTime(selectedCampaign.submission_deadline_at)}
            </p>
          ) : null}
        </div>
      )}

      {/* Fast Category Selection Pills */}
      {categoryChoices.length > 0 ? (
        <div className="space-y-2">
          <Label>Kategori Pencapaian</Label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih kategori pencapaian">
            {categoryChoices.map((cat) => {
              const active = cat.id === (selectedActivity?.category_id ?? categoryId);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    const firstInCat = campaignActivities.find(
                      (item) => item.category_id === cat.id,
                    );
                    setCategoryId(cat.id);
                    applyActivitySelection(firstInCat);
                  }}
                  className={cn(
                    'min-h-10 rounded-lg border px-3.5 text-sm font-medium transition-colors cursor-pointer',
                    active
                      ? 'border-primary/30 bg-primary text-primary-foreground'
                      : 'border-border bg-card text-foreground hover:bg-muted/70',
                  )}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary dark:text-brand-gold" />
            <span>{fieldMeta.categoryHelper}</span>
          </p>
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        {/* Activity Dropdown */}
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="activityId">Aktivitas Pencapaian</Label>
          <Select
            id="activityId"
            name="activityId"
            value={activityId}
            onChange={(event) => {
              const nextAct = campaignActivities.find((item) => item.id === event.target.value);
              applyActivitySelection(nextAct);
            }}
            required
          >
            <option value="" disabled>
              Pilih aktivitas
            </option>
            {activitiesInCategory.map((activity) => (
              <option key={activity.id} value={activity.id}>
                {activity.name}
              </option>
            ))}
          </Select>
          {selectedActivity?.description ? (
            <p className="text-xs text-muted-foreground">{selectedActivity.description}</p>
          ) : null}
        </div>

        {/* Title (Auto-populated when simple fixed rule, fully customizable) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="title">Judul Pencapaian</Label>
            {fieldMeta.canAutoTitle ? (
              <span className="text-[11px] font-medium text-muted-foreground">Terisi otomatis</span>
            ) : null}
          </div>
          <Input
            id="title"
            name="title"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              setTitleCustomized(true);
            }}
            minLength={3}
            maxLength={160}
            placeholder={fieldMeta.titlePlaceholder}
            required
          />
        </div>

        {/* Localized WIB Date */}
        <div className="space-y-1.5">
          <Label htmlFor="occurredAt">Tanggal Pencapaian (WIB)</Label>
          <Input
            id="occurredAt"
            name="occurredAt"
            type="date"
            value={occurredAt}
            onChange={(event) => {
              const nextDate = event.target.value;
              setOccurredAt(nextDate);
              if (fieldMeta.canAutoTitle && !titleCustomized) {
                setTitle(getAutoTitleForActivity(selectedActivity, nextDate));
              }
            }}
            required
          />
          {occurredAt ? (
            <p className="text-xs text-muted-foreground">
              {formatJakartaDateOnly(`${occurredAt}T12:00:00+07:00`)}
            </p>
          ) : null}
        </div>

        {/* Quantity / Rating Field ONLY when relevant rule requires a metric */}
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
              aria-invalid={preview.exceedsMaxQuantity}
              placeholder={fieldMeta.metricPlaceholder}
              required
            />
            {preview.exceedsMaxQuantity ? (
              <p className="text-xs text-destructive" role="alert">
                Nilai melebihi batas maksimal klaim ({selectedRule?.max_claim_quantity}).
              </p>
            ) : selectedRule?.max_claim_quantity ? (
              <p className="text-xs text-muted-foreground">
                Batas klaim per pengajuan: {selectedRule.max_claim_quantity}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Evidence Reference */}
        <div className={cn('space-y-1.5', !fieldMeta.needsMetricInput && 'sm:col-span-2')}>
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
            placeholder="Nomor tiket internal / tautan dokumen non-rahasia"
          />
          <p className="text-xs text-muted-foreground">
            Unggah berkas dinonaktifkan sementara hingga kebijakan penyimpanan disahkan. Jangan
            masukkan data nasabah atau nomor rekening.
          </p>
        </div>

        {/* Notes / Description */}
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="description">
            Catatan Tambahan{' '}
            <span className="font-normal text-muted-foreground">
              {fieldMeta.notesRequired ? '(wajib)' : '(opsional)'}
            </span>
          </Label>
          <Textarea
            id="description"
            name="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={1600}
            required={fieldMeta.notesRequired}
            placeholder={fieldMeta.descriptionPlaceholder}
          />
        </div>

        {/* Live Point Estimation Card */}
        <div
          id="submission-guidance"
          className="rounded-xl border border-brand-gold/40 bg-accent/65 px-5 py-4 sm:col-span-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-accent-foreground">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Estimasi Poin Sementara</span>
            </p>
            {selectedRule?.is_placeholder_demo ? (
              <Badge variant="gold">Aturan Demo Sintetis</Badge>
            ) : null}
          </div>

          {!selectedRule ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Pilih aktivitas aktif untuk menghitung estimasi poin.
            </p>
          ) : preview.insufficientMetric ? (
            <div className="mt-2 space-y-1">
              <p className="text-base font-semibold text-foreground">
                Estimasi belum dapat dihitung
              </p>
              <p className="text-xs text-muted-foreground">
                Masukkan kuantitas atau nilai pencapaian di atas terlebih dahulu agar estimasi dapat
                dihitung sesuai aturan aktif.
              </p>
            </div>
          ) : (
            <p className="mt-1.5 text-[28px] font-semibold tracking-tight text-foreground tabular-nums">
              {preview.points} poin
            </p>
          )}

          {selectedRule ? (
            <div className="mt-2 space-y-1 text-xs text-muted-foreground">
              <p>
                Skema aktif:{' '}
                <span className="font-medium text-foreground">{selectedRule.rule_name}</span>{' '}
                (Rentang {selectedRule.base_points}–{selectedRule.max_points} poin)
              </p>
              <p className="flex items-center gap-1.5 font-medium text-foreground">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" />
                <span>Poin akan masuk ke klasemen setelah pengajuan disetujui.</span>
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-border/80 pt-5 sm:flex-row sm:justify-end">
        <Link
          href="/employee/submissions"
          className={buttonVariants({ variant: 'outline', size: 'lg' })}
        >
          Batal
        </Link>
        <Button type="submit" size="lg" disabled={!canSubmit}>
          {pending ? 'Mengirim Pengajuan...' : 'Kirim untuk Review'}
        </Button>
      </div>
    </form>
  );
}
