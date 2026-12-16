'use client';

import { ArrowUpRight, CalendarClock, Eye, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import type { SubmissionRow } from '@/features/employee/server';
import { WithdrawButton } from '@/features/submissions/components/withdraw-button';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';
import { cn, formatPoints, unwrapRelation } from '@/lib/utils';

function getPointPresentation(sub: SubmissionRow): {
  label: string;
  sublabel: string;
  toneClass: string;
} {
  if (sub.status === 'approved') {
    return {
      label: `+${formatPoints(sub.awarded_points)} poin diperoleh`,
      sublabel: 'Resmi masuk klasemen',
      toneClass: 'text-success',
    };
  }
  if (sub.status === 'rejected' || sub.status === 'withdrawn') {
    return {
      label: '0 poin',
      sublabel: sub.status === 'rejected' ? 'Pengajuan ditolak' : 'Dibatalkan',
      toneClass: 'text-muted-foreground',
    };
  }
  return {
    label: `Estimasi ${formatPoints(sub.claimed_points)} poin`,
    sublabel: sub.status === 'revision_requested' ? 'Perlu diperbaiki' : 'Menunggu verifikasi',
    toneClass: 'text-foreground',
  };
}

function resolveRelations(sub: SubmissionRow) {
  const campaign = unwrapRelation(sub.campaigns);
  const activity = unwrapRelation(sub.activities);
  const category = activity ? unwrapRelation(activity.categories) : undefined;
  const sortedReviews = [...(sub.submission_reviews ?? [])].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );
  const latestNote = sortedReviews.find((item) => item.notes)?.notes ?? null;
  return { campaign, activity, category, sortedReviews, latestNote };
}

export function ActivityHistoryList({
  submissions,
  highlightId,
  locale = 'id-ID',
}: {
  submissions: readonly SubmissionRow[];
  highlightId?: string;
  locale?: 'id-ID' | 'en-US';
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId ? (submissions.find((item) => item.id === selectedId) ?? null) : null;

  const selectedRel = selected ? resolveRelations(selected) : null;
  const canWithdrawSelected = Boolean(
    selected && ['draft', 'submitted', 'revision_requested'].includes(selected.status),
  );

  return (
    <>
      <Card className="overflow-hidden">
        <CardContent className="divide-y divide-border/80 p-0">
          {submissions.map((submission) => {
            const { campaign, category, latestNote } = resolveRelations(submission);
            const points = getPointPresentation(submission);
            const needsRevision = submission.status === 'revision_requested';
            const isHighlighted = highlightId === submission.id;

            return (
              <div
                key={submission.id}
                className={cn(
                  'flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-muted/30 sm:px-5',
                  needsRevision && 'border-l-[3px] border-l-brand-gold bg-accent/25',
                  isHighlighted && !needsRevision && 'bg-primary/5',
                )}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/employee/submissions/${submission.id}`}
                        className="min-w-0 max-w-full truncate text-sm font-semibold text-foreground hover:underline"
                      >
                        {submission.title}
                      </Link>
                      <StatusBadge status={submission.status} />
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {campaign?.title ?? 'Kompetisi'} · {category?.name ?? 'Kategori'} ·{' '}
                      {formatJakartaDateOnly(submission.occurred_at, locale)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <p className={cn('text-sm font-semibold tabular-nums', points.toneClass)}>
                        {points.label}
                      </p>
                      <p className="text-[11px] text-muted-foreground">{points.sublabel}</p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {needsRevision ? (
                        <Link
                          href={`/employee/submissions/${submission.id}/revision`}
                          className={buttonVariants({ size: 'sm' })}
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Perbaiki</span>
                        </Link>
                      ) : null}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedId(submission.id)}
                        aria-label={`Lihat ringkas ${submission.title}`}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Ringkas</span>
                      </Button>

                      <Link
                        href={`/employee/submissions/${submission.id}`}
                        className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                        aria-label={`Buka halaman detail ${submission.title}`}
                      >
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </div>

                {needsRevision && latestNote ? (
                  <div className="rounded-lg border border-brand-gold/40 bg-card px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-accent-foreground">Catatan Reviewer: </span>
                    <span className="text-muted-foreground">{latestNote}</span>
                  </div>
                ) : submission.status === 'rejected' && latestNote ? (
                  <div className="rounded-lg border border-destructive/30 bg-destructive-surface/40 px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-destructive">Alasan Penolakan: </span>
                    <span className="text-muted-foreground">{latestNote}</span>
                  </div>
                ) : null}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Accessible Slide-Over Detail Sheet */}
      <Sheet open={Boolean(selected)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <SheetContent side="right" showCloseButton className="w-full max-w-md overflow-y-auto p-0">
          {selected && selectedRel ? (
            <div className="flex h-full flex-col justify-between">
              <div className="space-y-5 p-5">
                <SheetHeader className="p-0 pr-8">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={selected.status} />
                  </div>
                  <SheetTitle className="mt-2 text-lg">{selected.title}</SheetTitle>
                  <p className="text-xs text-muted-foreground">
                    {selectedRel.campaign?.title ?? 'Kompetisi'} ·{' '}
                    {selectedRel.category?.name ?? 'Kategori'} ·{' '}
                    {selectedRel.activity?.name ?? 'Aktivitas'}
                  </p>
                </SheetHeader>

                {selected.status === 'revision_requested' && selectedRel.latestNote ? (
                  <StateBanner
                    tone="warning"
                    title="Alasan Permintaan Revisi"
                    description={selectedRel.latestNote}
                    action={
                      <Link
                        href={`/employee/submissions/${selected.id}/revision`}
                        className={buttonVariants({ size: 'sm' })}
                      >
                        Perbaiki Sekarang
                      </Link>
                    }
                  />
                ) : selected.status === 'rejected' ? (
                  <StateBanner
                    tone="error"
                    title="Pengajuan Ditolak"
                    description={
                      selectedRel.latestNote ??
                      'Pengajuan belum memenuhi ketentuan yang berlaku sehingga tidak memperoleh poin resmi.'
                    }
                  />
                ) : null}

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-elevated/60 p-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Estimasi Awal</p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
                      {formatPoints(selected.claimed_points)} poin
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Poin Diperoleh</p>
                    <p
                      className={cn(
                        'mt-1 text-lg font-semibold tabular-nums',
                        selected.status === 'approved' && selected.awarded_points > 0
                          ? 'text-success'
                          : 'text-muted-foreground',
                      )}
                    >
                      {selected.status === 'approved'
                        ? `+${formatPoints(selected.awarded_points)} poin`
                        : '0 poin'}
                    </p>
                  </div>
                  <div className="col-span-2 border-t border-border/70 pt-3">
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CalendarClock className="h-3.5 w-3.5 text-brand-gold" />
                      <span>
                        Tanggal aktivitas: {formatJakartaDateOnly(selected.occurred_at, locale)}
                      </span>
                    </p>
                    {selected.submitted_at ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Dikirim pada: {formatJakartaDateTime(selected.submitted_at, locale)}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Catatan &amp; Bukti</p>
                  <p className="whitespace-pre-wrap rounded-xl border border-border bg-card p-3.5 text-sm leading-6 text-foreground">
                    {selected.description || 'Tidak ada catatan tambahan.'}
                  </p>
                </div>

                {selectedRel.sortedReviews.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">Riwayat Tinjauan</p>
                    <div className="space-y-2">
                      {selectedRel.sortedReviews.map((rev, idx) => (
                        <div
                          key={`${rev.created_at}-${idx}`}
                          className="rounded-lg border border-border p-3 text-xs space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <StatusBadge status={rev.decision} />
                            <div className="flex items-center gap-2">
                              {typeof rev.points_decided === 'number' && rev.points_decided > 0 ? (
                                <span className="font-semibold text-success tabular-nums">
                                  +{formatPoints(rev.points_decided)} poin
                                </span>
                              ) : null}
                              <span className="text-muted-foreground tabular-nums">
                                {formatJakartaDateTime(rev.created_at, locale)}
                              </span>
                            </div>
                          </div>
                          {rev.notes ? (
                            <p className="text-muted-foreground leading-5">{rev.notes}</p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="space-y-3 border-t border-border bg-elevated/40 p-5">
                {canWithdrawSelected ? <WithdrawButton submissionId={selected.id} /> : null}
                <Link
                  href={`/employee/submissions/${selected.id}`}
                  className={cn(buttonVariants({ variant: 'outline' }), 'w-full')}
                >
                  Buka Halaman Detail Lengkap
                </Link>
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}
