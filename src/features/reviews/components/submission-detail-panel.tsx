import { ArrowRight, CalendarClock, FileText, Info, ShieldAlert } from 'lucide-react';
import Link from 'next/link';

import { RegionalAccentMark } from '@/components/arena/illustrations';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import type { getSubmissionReviewDetail } from '@/features/governance/server';
import { ReviewControls } from '@/features/reviews/components/review-controls';
import { computeEstimatedPoints } from '@/features/submissions/scoring';
import { formatRuleTypeLabel } from '@/lib/presentation/labels';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';
import { formatPoints, unwrapRelation } from '@/lib/utils';

type SubmissionDetailData = NonNullable<
  Awaited<ReturnType<typeof getSubmissionReviewDetail>>['data']
>;

export function SubmissionDetailPanel({
  submission,
  reviewerId,
  nextHref,
  idempotencyKey,
  serverNowMs,
}: {
  submission: SubmissionDetailData;
  reviewerId: string;
  nextHref?: string | null;
  idempotencyKey: string;
  serverNowMs?: number;
}) {
  const profile = unwrapRelation(submission.profiles);
  const campaign = unwrapRelation(submission.campaigns);
  const region = unwrapRelation(submission.regions);
  const team = unwrapRelation(submission.teams);
  const activity = unwrapRelation(submission.activities);
  const category = activity ? unwrapRelation(activity.categories) : undefined;
  const rule =
    activity &&
    (Array.isArray(activity.point_rules)
      ? (activity.point_rules.find((item) => item.id === submission.point_rule_id) ??
        activity.point_rules[0])
      : activity.point_rules);

  const calculatedOfficial = computeEstimatedPoints(
    rule
      ? {
          base_points: rule.base_points,
          max_points: rule.max_points,
          scoring_mode: rule.scoring_mode,
          rule_type: rule.rule_type,
          rounding_mode: rule.rounding_mode,
          max_claim_quantity: rule.max_claim_quantity,
          rule_config: rule.rule_config as Record<string, unknown> | null,
        }
      : null,
    submission.declared_metric_value,
  );

  const isOwnSubmission = submission.user_id === reviewerId;
  const isActionable = submission.status === 'submitted' || submission.status === 'under_review';
  const isCampaignOpenForReview = Boolean(
    campaign &&
    (campaign.status === 'active' || campaign.status === 'closed') &&
    (!campaign.review_deadline_at ||
      serverNowMs === undefined ||
      new Date(campaign.review_deadline_at).getTime() >= serverNowMs),
  );
  const attachments = submission.submission_attachments ?? [];
  const reviewHistory = submission.submission_reviews ?? [];

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="border-b border-border/80 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {category?.name ? <Badge variant="navy">{category.name}</Badge> : null}
                {campaign?.title ? (
                  <span className="text-xs font-medium text-muted-foreground">
                    {campaign.title}
                  </span>
                ) : null}
              </div>
              <CardTitle className="text-lg leading-snug">{submission.title}</CardTitle>
            </div>
            <StatusBadge status={submission.status} />
          </div>
        </CardHeader>

        <CardContent className="space-y-5 pt-5">
          {/* Participant & Timing Metadata */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border/80 bg-elevated p-3.5">
              <p className="text-xs text-muted-foreground">Peserta &amp; Wilayah</p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                {profile?.full_name ?? 'Peserta'}
              </p>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <RegionalAccentMark regionName={region?.name} />
                <span>
                  {region?.name ?? 'Wilayah Area 3'}
                  {team?.name ? ` · ${team.name}` : ''}
                </span>
              </p>
              {profile?.job_title ? (
                <p className="mt-0.5 text-[11px] text-muted-foreground">{profile.job_title}</p>
              ) : null}
            </div>

            <div className="rounded-lg border border-border/80 bg-elevated p-3.5">
              <p className="text-xs text-muted-foreground">Waktu Pencapaian &amp; Kirim (WIB)</p>
              <p className="mt-1 text-sm font-semibold text-foreground">
                Kejadian: {formatJakartaDateOnly(submission.occurred_at)}
              </p>
              {submission.submitted_at ? (
                <p className="text-xs text-muted-foreground tabular-nums">
                  Dikirim: {formatJakartaDateTime(submission.submitted_at)}
                </p>
              ) : null}
              {campaign?.review_deadline_at ? (
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                  <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Batas review: {formatJakartaDateTime(campaign.review_deadline_at)}</span>
                </p>
              ) : null}
            </div>
          </div>

          {/* Calculated Official Points Banner */}
          <div className="grid gap-3 rounded-xl border border-brand-gold/35 bg-accent/30 p-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted-foreground">Aktivitas &amp; Kuantitas</p>
              <p className="mt-0.5 text-sm font-semibold text-foreground">
                {activity?.name ?? 'Aktivitas'}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {submission.declared_metric_value !== null
                  ? `Kuantitas: ${submission.declared_metric_value}`
                  : 'Tanpa input kuantitas'}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Estimasi Awal Peserta</p>
              <p className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">
                {formatPoints(submission.claimed_points)} poin
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Hitungan Sistem Saat Setuju</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-success">
                {calculatedOfficial.insufficientMetric
                  ? 'Perlu kuantitas > 0'
                  : `${formatPoints(calculatedOfficial.points)} poin resmi`}
              </p>
            </div>
          </div>

          {/* Description & Evidence Reference */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Keterangan &amp; Referensi Bukti
              </p>
              {activity?.requires_attachment ? (
                <Badge variant="gold">Aktivitas mensyaratkan referensi bukti</Badge>
              ) : null}
            </div>
            <p className="whitespace-pre-wrap rounded-lg border border-border bg-elevated/60 p-3.5 text-sm leading-6 text-foreground">
              {submission.description || 'Peserta tidak menambahkan catatan tambahan.'}
            </p>
            {activity?.description ? (
              <p className="text-xs text-muted-foreground">
                Ketentuan aktivitas: {activity.description}
              </p>
            ) : null}
          </div>

          {/* Evidence Attachment Metadata Summary (if present) */}
          {attachments.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Lampiran Terdaftar ({attachments.length})
              </p>
              <ul className="space-y-1.5">
                {attachments.map((att) => (
                  <li
                    key={att.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-elevated px-3 py-2 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">{att.original_filename}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-muted-foreground tabular-nums">
                      <Info className="h-3 w-3" aria-hidden="true" />
                      <span>
                        {Math.max(1, Math.round(att.file_size_bytes / 1024))} KB · Metadata saja
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* Point Rule Provenance */}
          {rule ? (
            <div className="rounded-lg border border-border bg-elevated/80 px-4 py-3 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-foreground">{rule.rule_name}</p>
                {rule.is_placeholder_demo ? <Badge variant="gold">Contoh Aturan</Badge> : null}
              </div>
              <p className="text-xs text-muted-foreground">
                Jenis aturan: {formatRuleTypeLabel(rule.rule_type ?? rule.scoring_mode)} · Rentang{' '}
                {rule.base_points}–{rule.max_points} poin · Nilai resmi dikunci saat persetujuan
                dicatat.
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Decision Controls Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Keputusan Verifikasi</CardTitle>
        </CardHeader>
        <CardContent>
          {isOwnSubmission ? (
            <StateBanner
              tone="error"
              title="Konflik Kepentingan Diblokir"
              description="Anda tidak dapat meninjau atau menyetujui pengajuan milik Anda sendiri."
            />
          ) : isActionable && !isCampaignOpenForReview ? (
            <StateBanner
              tone="warning"
              title="Kompetisi Tidak Membuka Peninjauan"
              description="Status kompetisi sedang dijeda/ditutup atau batas waktu verifikasi telah berakhir."
            />
          ) : isActionable ? (
            <ReviewControls
              submissionId={submission.id}
              initialIdempotencyKey={idempotencyKey}
              nextHref={nextHref}
            />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-elevated p-3.5 text-sm">
                <span className="text-xs font-medium text-muted-foreground">Status Terkini</span>
                <StatusBadge status={submission.status} />
              </div>
              <p className="text-xs text-muted-foreground">
                Pengajuan ini sudah memiliki keputusan atau ditarik oleh peserta.
              </p>
              {nextHref ? (
                <Link href={nextHref} className={buttonVariants({ className: 'w-full' })}>
                  <span>Lanjut ke Antrean Berikutnya</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Previous Review History */}
      {reviewHistory.length > 0 ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Riwayat Review Sebelumnya ({reviewHistory.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-2.5">
              {reviewHistory.map((review, index) => (
                <li
                  key={`${review.created_at}-${index}`}
                  className="rounded-lg border border-border bg-elevated/60 p-3 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge status={review.decision} />
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {formatJakartaDateTime(review.created_at)}
                    </span>
                  </div>
                  <p className="text-sm leading-5 text-foreground">
                    {review.notes || 'Tidak ada catatan tambahan.'}
                  </p>
                  {review.points_decided !== null ? (
                    <p className="text-xs font-semibold tabular-nums text-success">
                      {review.points_decided} poin diputuskan
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      ) : (
        <div className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Seluruh keputusan verifikasi tercatat permanen di riwayat audit.</span>
        </div>
      )}
    </div>
  );
}
