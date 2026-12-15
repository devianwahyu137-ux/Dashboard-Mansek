import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getSubmissionReviewDetail } from '@/features/governance/server';
import { ReviewControls } from '@/features/reviews/components/review-controls';
import { computeEstimatedPoints } from '@/features/submissions/scoring';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function ReviewerSubmissionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const reviewer = await requireWorkspaceAccess('/reviewer/queue');
  const { id } = await params;
  const result = await getSubmissionReviewDetail(id);

  if (result.error || !result.data) {
    return (
      <div
        className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        role="alert"
      >
        Pengajuan tidak tersedia atau di luar scope Anda. {result.error}
      </div>
    );
  }

  const submission = result.data;
  const profile = Array.isArray(submission.profiles) ? submission.profiles[0] : submission.profiles;
  const campaign = Array.isArray(submission.campaigns)
    ? submission.campaigns[0]
    : submission.campaigns;
  const region = Array.isArray(submission.regions) ? submission.regions[0] : submission.regions;
  const activity = Array.isArray(submission.activities)
    ? submission.activities[0]
    : submission.activities;
  const category =
    activity && (Array.isArray(activity.categories) ? activity.categories[0] : activity.categories);
  const rule =
    activity &&
    (Array.isArray(activity.point_rules) ? activity.point_rules[0] : activity.point_rules);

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

  const isOwnSubmission = submission.user_id === reviewer.id;
  const initialIdempotencyKey = crypto.randomUUID();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Detail Review"
        breadcrumbs={[
          { label: 'Ringkasan', href: '/reviewer' },
          { label: 'Antrean', href: '/reviewer/queue' },
          { label: 'Detail' },
        ]}
        title={submission.title}
        description={`${campaign?.title ?? 'Campaign'} · ${category?.name ?? 'Kategori'} · ${profile?.full_name ?? 'Peserta'} (${region?.name ?? 'Region'})`}
        actions={
          <Link
            href="/reviewer/queue"
            className="inline-flex min-h-10 items-center rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-muted"
          >
            Kembali ke Antrean
          </Link>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle>Informasi Pencapaian</CardTitle>
            <StatusBadge status={submission.status} />
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">Peserta &amp; Region</p>
                <p className="mt-1 text-sm font-medium">
                  {profile?.full_name ?? '—'} · {profile?.employee_code ?? '—'}
                </p>
                <p className="text-xs text-muted-foreground">{region?.name ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  Tanggal pencapaian &amp; kirim (WIB)
                </p>
                <p className="mt-1 text-sm">{formatJakartaDateOnly(submission.occurred_at)}</p>
                {submission.submitted_at ? (
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Dikirim: {formatJakartaDateTime(submission.submitted_at)}
                  </p>
                ) : null}
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Kuantitas Tercatat</p>
                <p className="mt-1 font-mono text-sm tabular-nums">
                  {submission.declared_metric_value ?? 'Tidak diisi'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Estimasi Employee vs Hitungan Resmi</p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums">
                  {submission.claimed_points} →{' '}
                  <span className="text-success">{calculatedOfficial.points} poin</span>
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Deskripsi &amp; referensi bukti</p>
              <p className="mt-1.5 whitespace-pre-wrap rounded-md border border-border bg-muted/25 p-3.5 text-sm leading-6">
                {submission.description || 'Tidak ada deskripsi.'}
              </p>
            </div>

            {rule ? (
              <div className="rounded-md border border-border bg-muted/40 px-4 py-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Aturan Poin Aktif
                  </p>
                  {rule.is_placeholder_demo ? <Badge variant="gold">Demo Sintetis</Badge> : null}
                </div>
                <p className="text-sm font-medium">{rule.rule_name}</p>
                <p className="text-xs text-muted-foreground">
                  Jenis: {rule.rule_type ?? rule.scoring_mode} · Rentang {rule.base_points}–
                  {rule.max_points} poin · Poin resmi dihitung ulang oleh fungsi database saat
                  disetujui.
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Keputusan Review</CardTitle>
          </CardHeader>
          <CardContent>
            {isOwnSubmission ? (
              <div
                className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                role="alert"
              >
                Anda tidak dapat meninjau atau menyetujui pengajuan milik Anda sendiri.
              </div>
            ) : submission.status === 'submitted' || submission.status === 'under_review' ? (
              <ReviewControls
                submissionId={submission.id}
                initialIdempotencyKey={initialIdempotencyKey}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Pengajuan berstatus <span className="font-medium">{submission.status}</span> dan
                tidak lagi terbuka untuk keputusan baru.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {submission.submission_reviews?.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Riwayat Keputusan Review</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-3">
              {submission.submission_reviews.map((review, index) => (
                <li
                  key={`${review.created_at}-${index}`}
                  className="rounded-md border border-border p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={review.decision} />
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {formatJakartaDateTime(review.created_at)}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground leading-5">
                    {review.notes || 'Tidak ada catatan.'}
                  </p>
                  {review.points_decided !== null ? (
                    <p className="font-mono text-xs font-semibold tabular-nums">
                      {review.points_decided} poin diputuskan
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
