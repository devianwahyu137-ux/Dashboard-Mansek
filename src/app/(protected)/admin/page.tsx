import { Activity, Award, CheckCircle2, Clock3, Gift, Trophy, Users } from 'lucide-react';
import Link from 'next/link';

import { ComparisonBarChart } from '@/components/charts/comparison-bar-chart';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MetricCard } from '@/components/ui/metric-card';
import { PageHeader } from '@/components/ui/page-header';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getAdminMetrics } from '@/features/governance/server';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function AdminWorkspacePage() {
  const user = await requireWorkspaceAccess('/admin');
  const metrics = await getAdminMetrics();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace Administrator"
        title={`Ringkasan Operasional — ${user.fullName}`}
        description="Metrik dihitung langsung dari tabel campaigns, submissions, campaign_participants, point_ledger, rewards, dan audit_logs."
        status="Administrator"
      />

      {metrics.error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          Sebagian metrik tidak dapat dimuat. {metrics.error}
        </div>
      ) : null}

      <section
        aria-label="Metrik administrasi"
        className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:grid-cols-4"
      >
        <MetricCard
          label="Campaign Aktif"
          value={String(metrics.activeCampaigns)}
          detail="Status = active"
          icon={Activity}
          accent="gold"
        />
        <MetricCard
          label="Peserta Eligible"
          value={String(metrics.eligibleParticipants)}
          detail="Membership aktif & eligible"
          icon={Users}
          accent="success"
        />
        <MetricCard
          label="Menunggu Review"
          value={String(metrics.pendingSubmissions)}
          detail="Submitted / under review"
          icon={Clock3}
        />
        <MetricCard
          label="Disetujui"
          value={String(metrics.approvedSubmissions)}
          detail="Status disetujui"
          icon={CheckCircle2}
          accent="success"
        />
        <MetricCard
          label="Ditolak"
          value={String(metrics.rejectedSubmissions)}
          detail="Tidak menghasilkan poin"
          icon={Award}
        />
        <MetricCard
          label="Poin Awarded"
          value={String(metrics.totalAwardedPoints)}
          detail="Jumlah seluruh ledger delta"
          icon={Trophy}
          accent="gold"
        />
        <MetricCard
          label="Tingkat Partisipasi"
          value={`${metrics.participationRate}%`}
          detail="Peserta pengaju unik ÷ eligible"
          icon={Activity}
        />
        <MetricCard
          label="Reward Aktif"
          value={String(metrics.activeRewards)}
          detail="Katalog reward aktif"
          icon={Gift}
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Performa Poin per Region</CardTitle>
          </CardHeader>
          <CardContent>
            <ComparisonBarChart
              title="Grafik poin ledger per region"
              data={metrics.regionalPoints}
              tone="gold"
              emptyMessage="Belum ada poin regional pada Point Ledger."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Performa Poin per Kategori</CardTitle>
          </CardHeader>
          <CardContent>
            <ComparisonBarChart
              title="Grafik poin ledger per kategori"
              data={metrics.categoryPoints}
              tone="success"
              emptyMessage="Belum ada poin kategori pada Point Ledger."
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader>
            <CardTitle>Modul Administrasi</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/admin/campaigns"
              className="min-h-20 rounded-md border border-border p-4 hover:bg-muted/60 transition-colors"
            >
              <span className="font-semibold">Campaign, Kategori &amp; Aturan</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                Buat, ubah draft, konfigurasi aktivitas &amp; poin, aktifkan, tutup, dan finalisasi.
              </span>
            </Link>
            <Link
              href="/admin/rewards"
              className="min-h-20 rounded-md border border-border p-4 hover:bg-muted/60 transition-colors"
            >
              <span className="font-semibold">Reward &amp; Distribusi</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                Tambah katalog reward, tetapkan penghargaan, dan perbarui status pengiriman.
              </span>
            </Link>
            <Link
              href="/admin/participants"
              className="min-h-20 rounded-md border border-border p-4 hover:bg-muted/60 transition-colors"
            >
              <span className="font-semibold">Peserta, Region &amp; Peran</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                Kelola cakupan wilayah, tim, status akun, dan multi-role pengguna.
              </span>
            </Link>
            <Link
              href="/admin/audit"
              className="min-h-20 rounded-md border border-border p-4 hover:bg-muted/60 transition-colors"
            >
              <span className="font-semibold">Audit &amp; Point Ledger</span>
              <span className="mt-1 block text-sm text-muted-foreground">
                Pantau log sensitif dan jalankan penyesuaian atau reversal ledger terkontrol.
              </span>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Aktivitas Administrasi Terbaru</CardTitle>
          </CardHeader>
          <CardContent>
            {metrics.recentAudit.length ? (
              <ol className="space-y-3">
                {metrics.recentAudit.map((row) => (
                  <li key={row.id} className="border-b border-border pb-3 last:border-0 last:pb-0">
                    <p className="text-sm font-medium">{row.action}</p>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">
                      {formatJakartaDateTime(row.created_at)}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">Belum ada aktivitas administrasi.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
