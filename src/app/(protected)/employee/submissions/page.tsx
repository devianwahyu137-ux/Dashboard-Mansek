import { Award, Plus } from 'lucide-react';
import Link from 'next/link';

import { Button, buttonVariants } from '@/components/ui/button';
import { ContentContainer } from '@/components/ui/content-container';
import { EmptyState } from '@/components/ui/empty-state';
import { Label, Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { StateBanner } from '@/components/ui/state-banner';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getEmployeeSubmissions } from '@/features/employee/server';
import { ActivityHistoryList } from '@/features/submissions/components/activity-history-list';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

type HistoryGroup = 'all' | 'in_progress' | 'action_required' | 'completed';

const GROUP_MAPPING: Record<Exclude<HistoryGroup, 'all'>, readonly string[]> = {
  in_progress: ['submitted', 'under_review'],
  action_required: ['revision_requested'],
  completed: ['approved', 'rejected', 'withdrawn'],
};

const EXACT_STATUS_VALUES = new Set([
  'draft',
  'submitted',
  'under_review',
  'revision_requested',
  'approved',
  'rejected',
  'withdrawn',
]);

export default async function SubmissionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string;
    detail?: string;
    submitted?: string;
    highlight?: string;
    resubmitted?: string;
    withdrawn?: string;
  }>;
}) {
  const user = await requireWorkspaceAccess('/employee/submissions');
  const params = await searchParams;
  const result = await getEmployeeSubmissions(user.id);
  const allSubmissions = result.data;

  const activeGroup: HistoryGroup =
    params.status === 'in_progress' ||
    params.status === 'action_required' ||
    params.status === 'completed'
      ? params.status
      : 'all';

  // Preserve exact status deep links if someone navigates with ?status=approved or ?detail=approved
  const detailStatus =
    params.detail && EXACT_STATUS_VALUES.has(params.detail)
      ? params.detail
      : params.status && EXACT_STATUS_VALUES.has(params.status)
        ? params.status
        : undefined;

  const rawFiltered = allSubmissions.filter((item) => {
    if (detailStatus) return item.status === detailStatus;
    if (activeGroup === 'all') return true;
    return GROUP_MAPPING[activeGroup].includes(item.status);
  });

  // Prioritize items requiring immediate revision at top of the list when browsing All.
  const filteredSubmissions =
    activeGroup === 'all' && !detailStatus
      ? [
          ...rawFiltered.filter((item) => item.status === 'revision_requested'),
          ...rawFiltered.filter((item) => item.status !== 'revision_requested'),
        ]
      : rawFiltered;

  const counts = {
    all: allSubmissions.length,
    in_progress: allSubmissions.filter((i) => GROUP_MAPPING.in_progress.includes(i.status)).length,
    action_required: allSubmissions.filter((i) => GROUP_MAPPING.action_required.includes(i.status))
      .length,
    completed: allSubmissions.filter((i) => GROUP_MAPPING.completed.includes(i.status)).length,
  };

  return (
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Pengajuan Saya"
        breadcrumbs={[{ label: 'Beranda', href: '/employee' }, { label: 'Pengajuan Saya' }]}
        title="Riwayat & Status Pengajuan"
        description="Pantau pengajuan yang sedang ditinjau, segera perbaiki klaim berstatus perlu revisi, dan cek perolehan poin Anda."
        actions={
          <Link href="/employee/submissions/new" className={buttonVariants({ size: 'lg' })}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Ajukan Pencapaian</span>
          </Link>
        }
      />

      {params.submitted === '1' ? (
        <StateBanner
          tone="success"
          title="Pengajuan berhasil dikirim"
          description="Pengajuan Anda kini masuk ke antrean verifikasi. Poin akan masuk ke klasemen setelah pengajuan disetujui."
          action={
            params.highlight ? (
              <Link
                href={`/employee/submissions/${params.highlight}`}
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                Lihat Detail Pengajuan
              </Link>
            ) : undefined
          }
        />
      ) : null}
      {params.resubmitted === '1' ? (
        <StateBanner
          tone="success"
          title="Revisi berhasil dikirim"
          description="Perbaikan pengajuan telah dikirim kembali untuk peninjauan Reviewer."
        />
      ) : null}
      {params.withdrawn === '1' ? (
        <StateBanner tone="info" description="Pengajuan telah dibatalkan." />
      ) : null}

      {result.error ? (
        <StateBanner tone="error" description={`Riwayat belum dapat dimuat. ${result.error}`} />
      ) : null}

      {counts.action_required > 0 && activeGroup !== 'action_required' ? (
        <StateBanner
          tone="warning"
          title={`${counts.action_required} pengajuan memerlukan revisi`}
          description="Pengajuan revisi diprioritaskan pada urutan teratas agar segera diperbarui dan dikirim ulang."
          action={
            <Link
              href="/employee/submissions?status=action_required"
              className={buttonVariants({ size: 'sm' })}
            >
              Tampilkan Hanya Revisi
            </Link>
          }
        />
      ) : null}

      {/* Simplified Primary Status Groups + Secondary Detailed Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter status aktivitas">
          {(
            [
              ['all', `Semua (${counts.all})`],
              ['in_progress', `Diproses (${counts.in_progress})`],
              ['action_required', `Perlu Tindakan (${counts.action_required})`],
              ['completed', `Selesai (${counts.completed})`],
            ] as const
          ).map(([value, label]) => {
            const active = !detailStatus && activeGroup === value;
            return (
              <Link
                key={value}
                href={
                  value === 'all'
                    ? '/employee/submissions'
                    : `/employee/submissions?status=${value}`
                }
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-10 items-center rounded-lg border px-3.5 text-xs font-medium transition-colors sm:text-sm',
                  active
                    ? 'border-primary/30 bg-primary text-primary-foreground'
                    : value === 'action_required' && counts.action_required > 0
                      ? 'border-brand-gold/50 bg-accent text-accent-foreground hover:border-brand-gold'
                      : 'border-border bg-card text-foreground hover:bg-muted/70',
                )}
              >
                {label}
              </Link>
            );
          })}
        </div>

        <form
          key={`${activeGroup}:${detailStatus ?? ''}`}
          action="/employee/submissions"
          className="flex items-end gap-2"
        >
          <div className="w-48 space-y-1">
            <Label htmlFor="detail" className="text-xs text-muted-foreground">
              Filter Rinci (Opsional)
            </Label>
            <Select id="detail" name="detail" defaultValue={detailStatus ?? ''}>
              <option value="">Semua rincian</option>
              <option value="draft">Draf</option>
              <option value="submitted">Menunggu verifikasi</option>
              <option value="under_review">Dalam review</option>
              <option value="revision_requested">Perlu revisi</option>
              <option value="approved">Disetujui</option>
              <option value="rejected">Ditolak</option>
              <option value="withdrawn">Dibatalkan</option>
            </Select>
          </div>
          <Button type="submit" variant="outline" size="lg">
            Saring
          </Button>
        </form>
      </div>

      {filteredSubmissions.length ? (
        <ActivityHistoryList
          submissions={filteredSubmissions}
          highlightId={params.highlight}
          locale={user.preferredLocale}
        />
      ) : (
        <EmptyState
          icon={Award}
          illustration="empty-filter"
          title="Belum ada aktivitas pada filter ini"
          description="Kirim pencapaian baru atau reset filter untuk melihat seluruh riwayat pengajuan Anda."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {activeGroup !== 'all' || detailStatus ? (
                <Link
                  href="/employee/submissions"
                  className={buttonVariants({ variant: 'outline', size: 'lg' })}
                >
                  Reset Filter
                </Link>
              ) : null}
              <Link href="/employee/submissions/new" className={buttonVariants({ size: 'lg' })}>
                Ajukan Pencapaian
              </Link>
            </div>
          }
        />
      )}
    </ContentContainer>
  );
}
