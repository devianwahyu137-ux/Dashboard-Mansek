import { Award, Bell, ClipboardCheck, Clock3, Gift, Target, Trophy } from 'lucide-react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { MetricCard } from '@/components/ui/metric-card';
import { PageHeader } from '@/components/ui/page-header';
import { ProgressBar } from '@/components/ui/progress-bar';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import {
  getEmployeeCampaigns,
  getEmployeeLedger,
  getEmployeeNotifications,
  getEmployeeSubmissions,
  getLeaderboardData,
  getRewards,
} from '@/features/employee/server';
import { markNotificationReadAction } from '@/features/submissions/actions';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function EmployeeWorkspacePage() {
  const user = await requireWorkspaceAccess('/employee');
  const [
    campaignResult,
    submissionResult,
    ledgerResult,
    leaderboardResult,
    rewardResult,
    notifResult,
  ] = await Promise.all([
    getEmployeeCampaigns(),
    getEmployeeSubmissions(),
    getEmployeeLedger(user.id),
    getLeaderboardData(),
    getRewards(user.id),
    getEmployeeNotifications(user.id),
  ]);

  const currentCampaign = campaignResult.data.find((campaign) => campaign.status === 'active');
  const verifiedPoints = ledgerResult.data.reduce((sum, entry) => sum + entry.points_delta, 0);
  const pendingSubmissions = submissionResult.data.filter((item) =>
    ['submitted', 'under_review', 'revision_requested'].includes(item.status),
  ).length;
  const personalRank = leaderboardResult.entries.find(
    (row) => row.is_current_user || row.employee_code === user.employeeCode,
  );
  const nextReward = rewardResult.rewards.find(
    (reward) => (reward.min_points_required ?? 0) > verifiedPoints,
  );
  const activeRewardTarget =
    nextReward?.min_points_required ?? rewardResult.rewards[0]?.min_points_required ?? 100;

  const dataError =
    campaignResult.error ??
    submissionResult.error ??
    ledgerResult.error ??
    leaderboardResult.error ??
    rewardResult.error;

  return (
    <div>
      <PageHeader
        eyebrow="Ringkasan Employee"
        title={`Selamat datang, ${user.fullName}`}
        description={`${user.regionName ?? 'Region belum ditetapkan'}${user.teamName ? ` · ${user.teamName}` : ''} · ${user.employeeCode}`}
        status="Workspace Aktif"
        actions={
          <Link
            href="/employee/submissions/new"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground sm:w-auto"
          >
            <Award className="h-4 w-4" /> Ajukan Pencapaian
          </Link>
        }
      />

      {dataError ? (
        <div
          className="mb-5 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          Sebagian data database tidak dapat dimuat. {dataError}
        </div>
      ) : null}

      <section
        aria-label="Ringkasan performa"
        className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:grid-cols-4"
      >
        <MetricCard
          label="Poin Terverifikasi"
          value={String(verifiedPoints)}
          detail="Sumber: Point Ledger"
          icon={Target}
          accent="gold"
        />
        <MetricCard
          label="Klasemen Saat Ini"
          value={personalRank ? `#${personalRank.rank_position}` : '—'}
          detail="Master Leaderboard"
          icon={Trophy}
          accent="success"
        />
        <MetricCard
          label="Menunggu Review"
          value={String(pendingSubmissions)}
          detail="Termasuk perlu revisi"
          icon={Clock3}
        />
        <MetricCard
          label="Campaign Aktif"
          value={String(campaignResult.data.filter((item) => item.status === 'active').length)}
          detail="Periode berjalan"
          icon={ClipboardCheck}
        />
      </section>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(290px,0.6fr)]">
        <div className="space-y-5 min-w-0">
          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Progres Pribadi &amp; Campaign Aktif</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  Progres dihitung dari total entri Point Ledger terverifikasi.
                </p>
              </div>
              {currentCampaign ? <Badge variant="success">Aktif</Badge> : null}
            </CardHeader>
            <CardContent className="space-y-4">
              {currentCampaign ? (
                <div className="rounded-md border border-border bg-muted/25 p-4 space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <h2 className="font-semibold">{currentCampaign.title}</h2>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                        {currentCampaign.description}
                      </p>
                      <p className="mt-2 font-mono text-xs text-muted-foreground">
                        Batas pengajuan:{' '}
                        {formatJakartaDateTime(currentCampaign.submission_deadline_at)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Link
                        href={`/employee/campaigns/${currentCampaign.id}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-muted"
                      >
                        Lihat Detail
                      </Link>
                      <Link
                        href={`/employee/submissions/new?campaign=${currentCampaign.id}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"
                      >
                        Ajukan Sekarang
                      </Link>
                    </div>
                  </div>
                  <ProgressBar
                    label={
                      nextReward
                        ? `Target Reward Berikutnya: ${nextReward.title}`
                        : 'Target Milestone Reward Aktif'
                    }
                    value={verifiedPoints}
                    max={activeRewardTarget}
                    tone="gold"
                  />
                </div>
              ) : (
                <EmptyState
                  icon={ClipboardCheck}
                  title="Belum ada campaign aktif"
                  description="Campaign aktif akan muncul setelah administrator mengaktifkan dan menerapkan eligibility."
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between gap-3">
              <CardTitle>Aktivitas Pengajuan Terbaru</CardTitle>
              <Link
                href="/employee/submissions"
                className="text-xs font-medium text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
              >
                Lihat Semua
              </Link>
            </CardHeader>
            <CardContent>
              {submissionResult.data.length ? (
                <div className="divide-y divide-border">
                  {submissionResult.data.slice(0, 5).map((submission) => (
                    <Link
                      key={submission.id}
                      href={`/employee/submissions/${submission.id}`}
                      className="flex min-h-16 items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:bg-muted/30 rounded-sm px-1 -mx-1"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{submission.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatJakartaDateOnly(submission.occurred_at)} · Est.{' '}
                          <span className="font-mono">{submission.claimed_points}</span> · Award{' '}
                          <span className="font-mono font-semibold text-foreground">
                            {submission.awarded_points}
                          </span>
                        </p>
                      </div>
                      <StatusBadge status={submission.status} />
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Award}
                  title="Belum ada pengajuan"
                  description="Ajukan pencapaian pertama Anda pada campaign yang tersedia."
                  action={
                    <Link
                      href="/employee/submissions/new"
                      className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
                    >
                      Ajukan Pencapaian
                    </Link>
                  }
                />
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <CardTitle>Klasemen Ringkas</CardTitle>
              <Badge variant="gold">Master</Badge>
            </CardHeader>
            <CardContent>
              {leaderboardResult.entries.length ? (
                <ol className="space-y-2">
                  {leaderboardResult.entries.slice(0, 5).map((row) => (
                    <li
                      key={row.user_id}
                      className={`grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-2 rounded-md border px-3 py-2.5 ${
                        row.is_current_user || row.employee_code === user.employeeCode
                          ? 'border-brand-gold/50 bg-accent/60'
                          : 'border-border'
                      }`}
                    >
                      <span className="font-mono text-xs font-semibold tabular-nums">
                        #{row.rank_position}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{row.full_name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {row.region_name}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-semibold tabular-nums">
                        {row.total_points}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Peringkat akan muncul setelah poin terverifikasi tersedia.
                </p>
              )}
              <Link
                href="/employee/leaderboard"
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-md border border-border bg-card text-sm font-medium hover:bg-muted"
              >
                Buka Leaderboard Lengkap
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Gift className="h-4 w-4 text-brand-gold" />
                <span>Reward &amp; Notifikasi</span>
              </CardTitle>
              <Link
                href="/employee/rewards"
                className="text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Detail
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-md border border-border bg-muted/30 p-3 text-xs space-y-1">
                <p className="font-semibold text-foreground">
                  {rewardResult.awards.length
                    ? `${rewardResult.awards.length} Penghargaan Tercatat`
                    : `${rewardResult.rewards.length} Reward Aktif Tersedia`}
                </p>
                <p className="text-muted-foreground">
                  Reward bersifat pengakuan internal; bukan sistem penukaran uang tunai.
                </p>
              </div>

              {notifResult.data.length ? (
                <ul className="space-y-2">
                  {notifResult.data.slice(0, 3).map((notif) => (
                    <li
                      key={notif.id}
                      className={`rounded-md border p-3 text-xs ${
                        notif.is_read
                          ? 'border-border bg-card'
                          : 'border-brand-gold/40 bg-accent/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-foreground flex items-center gap-1.5">
                          <Bell className="h-3.5 w-3.5 text-brand-gold shrink-0" />
                          <span>{notif.title}</span>
                        </p>
                        {!notif.is_read ? (
                          <form action={markNotificationReadAction}>
                            <input type="hidden" name="notificationId" value={notif.id} />
                            <button
                              type="submit"
                              className="text-[11px] font-medium text-primary underline-offset-2 hover:underline shrink-0"
                            >
                              Tandai dibaca
                            </button>
                          </form>
                        ) : null}
                      </div>
                      <p className="mt-1 text-muted-foreground leading-5">{notif.body}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">Belum ada notifikasi terbaru.</p>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
