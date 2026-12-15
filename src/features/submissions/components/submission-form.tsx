'use client';

import { AlertCircle, Info, ShieldCheck } from 'lucide-react';
import { useActionState, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import type { ActivityOption, CampaignRow } from '@/features/employee/server';
import { createSubmissionAction, type SubmissionActionState } from '@/features/submissions/actions';
import { computeEstimatedPoints } from '@/features/submissions/scoring';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

interface SubmissionFormProps {
  campaigns: CampaignRow[];
  activities: ActivityOption[];
  initialCampaignId?: string;
  initialIdempotencyKey: string;
  defaultOccurredAt?: string;
}

export function SubmissionForm({
  campaigns,
  activities,
  initialCampaignId,
  initialIdempotencyKey,
  defaultOccurredAt = '',
}: SubmissionFormProps) {
  const [state, formAction, pending] = useActionState<SubmissionActionState, FormData>(
    createSubmissionAction,
    { ok: true },
  );

  const defaultCampaignId =
    campaigns.find((c) => c.id === initialCampaignId)?.id ?? campaigns[0]?.id ?? '';
  const [campaignId, setCampaignId] = useState(defaultCampaignId);
  const [activityId, setActivityId] = useState(
    activities.find((item) => item.campaign_id === defaultCampaignId)?.id ?? '',
  );
  const [title, setTitle] = useState('');
  const [occurredAt, setOccurredAt] = useState(defaultOccurredAt);
  const [declaredMetricValue, setDeclaredMetricValue] = useState('');
  const [description, setDescription] = useState('');
  const [evidenceReference, setEvidenceReference] = useState('');

  const selectedCampaign = campaigns.find((c) => c.id === campaignId);
  const campaignActivities = activities.filter((item) => item.campaign_id === campaignId);
  const selectedActivity = campaignActivities.find((item) => item.id === activityId);
  const selectedRule = selectedActivity?.point_rules?.[0];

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
    numericMetric,
  );

  return (
    <form action={formAction} className="space-y-6" aria-describedby="submission-guidance">
      <input type="hidden" name="idempotencyKey" value={initialIdempotencyKey} />
      <input type="hidden" name="pointRuleId" value={selectedRule?.id ?? ''} />

      {state.error ? (
        <div
          className="flex items-start gap-2.5 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      ) : null}

      <div
        id="submission-guidance"
        className="flex items-start gap-3 rounded-md border border-border bg-muted/45 p-3.5 text-sm text-muted-foreground"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
        <div className="space-y-1">
          <p className="font-medium text-foreground">
            Poin resmi baru tercatat setelah verifikasi Reviewer.
          </p>
          <p className="text-xs leading-5">
            Nilai estimasi dihitung dari aturan aktif dan tidak dapat diubah manual. Master
            Leaderboard bukan kategori pengajuan.
          </p>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="campaignId">1. Pilih Campaign</Label>
          <select
            id="campaignId"
            name="campaignId"
            value={campaignId}
            onChange={(event) => {
              const nextCampaignId = event.target.value;
              setCampaignId(nextCampaignId);
              const firstActivity = activities.find((item) => item.campaign_id === nextCampaignId);
              setActivityId(firstActivity?.id ?? '');
            }}
            className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            required
          >
            <option value="" disabled>
              Pilih campaign aktif
            </option>
            {campaigns.map((campaign) => (
              <option key={campaign.id} value={campaign.id}>
                {campaign.title}
              </option>
            ))}
          </select>
          {selectedCampaign ? (
            <p className="text-xs text-muted-foreground">
              Batas pengajuan: {formatJakartaDateTime(selectedCampaign.submission_deadline_at)}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="activityId">2. Kategori &amp; Aktivitas</Label>
          <select
            id="activityId"
            name="activityId"
            value={activityId}
            onChange={(event) => setActivityId(event.target.value)}
            className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            required
          >
            <option value="" disabled>
              Pilih aktivitas
            </option>
            {campaignActivities.map((activity) => {
              const category = Array.isArray(activity.categories)
                ? activity.categories[0]
                : activity.categories;
              return (
                <option key={activity.id} value={activity.id}>
                  {category?.name ?? 'Kategori'} — {activity.name}
                </option>
              );
            })}
          </select>
          {selectedActivity?.description ? (
            <p className="text-xs text-muted-foreground">{selectedActivity.description}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="title">3. Judul Pencapaian</Label>
          <Input
            id="title"
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            minLength={3}
            maxLength={160}
            className="h-11"
            placeholder="Contoh: Partisipasi Townhall Edukasi Regional"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="occurredAt">4. Tanggal Pencapaian (WIB)</Label>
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

        <div className="space-y-2">
          <Label htmlFor="declaredMetricValue">
            5. Kuantitas / Nilai Pencapaian{' '}
            <span className="text-muted-foreground font-normal">(opsional)</span>
          </Label>
          <Input
            id="declaredMetricValue"
            name="declaredMetricValue"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={declaredMetricValue}
            onChange={(event) => setDeclaredMetricValue(event.target.value)}
            className="h-11"
            placeholder="Contoh: 1"
          />
          {preview.exceedsMaxQuantity ? (
            <p className="text-xs text-destructive" role="alert">
              Nilai melebihi batas maksimal klaim ({selectedRule?.max_claim_quantity}).
            </p>
          ) : selectedRule?.max_claim_quantity ? (
            <p className="text-xs text-muted-foreground">
              Batas kuantitas klaim: {selectedRule.max_claim_quantity}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="evidenceReference">
            6. Referensi Bukti Internal{' '}
            <span className="text-muted-foreground font-normal">(opsional)</span>
          </Label>
          <Input
            id="evidenceReference"
            name="evidenceReference"
            value={evidenceReference}
            onChange={(event) => setEvidenceReference(event.target.value)}
            maxLength={300}
            className="h-11"
            placeholder="Nomor tiket / tautan internal non-rahasia"
          />
          <p className="text-xs text-muted-foreground">
            Unggah berkas dinonaktifkan sementara hingga kebijakan keamanan penyimpanan disahkan.
          </p>
        </div>

        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="description">7. Deskripsi Pencapaian</Label>
          <textarea
            id="description"
            name="description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={4}
            maxLength={1600}
            className="w-full rounded-md border border-input bg-card px-3 py-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            placeholder="Jelaskan ringkas aktivitas, tanggal kegiatan, serta konteks pencapaian tanpa mencantumkan data nasabah atau nomor rekening."
          />
        </div>

        <div className="rounded-md border border-brand-gold/35 bg-accent/55 px-4 py-4 sm:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Estimasi Poin Sementara
            </p>
            {selectedRule?.is_placeholder_demo ? (
              <Badge variant="gold">Aturan Demo Sintetis</Badge>
            ) : null}
          </div>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
            {selectedRule ? `${preview.points} poin` : '—'}
          </p>
          {selectedRule ? (
            <div className="mt-1.5 space-y-1 text-xs text-muted-foreground">
              <p>
                Aturan:{' '}
                <span className="font-medium text-foreground">{selectedRule.rule_name}</span>{' '}
                (Rentang {selectedRule.base_points}–{selectedRule.max_points} poin)
              </p>
              <p className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-success shrink-0" />
                <span>
                  Poin resmi dihitung ulang di server dan masuk ke Point Ledger saat disetujui.
                </span>
              </p>
            </div>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              Pilih aktivitas aktif untuk melihat estimasi poin.
            </p>
          )}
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
        <Button
          type="submit"
          className="min-h-11"
          disabled={
            pending || !campaignId || !activityId || !selectedRule?.id || preview.exceedsMaxQuantity
          }
        >
          {pending ? 'Mengirim Pengajuan...' : 'Kirim untuk Review'}
        </Button>
      </div>
    </form>
  );
}
