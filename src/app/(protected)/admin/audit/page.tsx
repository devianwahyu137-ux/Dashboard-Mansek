import { ShieldCheck, Trophy } from 'lucide-react';
import Link from 'next/link';

import { ControlSubnav } from '@/components/layout/control-subnav';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StateBanner } from '@/components/ui/state-banner';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { LedgerAdjustmentForm } from '@/features/governance/components/audit-controls';
import { getAdminAuditRows } from '@/features/governance/server';
import { ROLE_LABELS, type RoleCode } from '@/lib/auth/rbac';
import {
  formatAuditActionLabel,
  formatAuditEntityLabel,
  formatLedgerEntryLabel,
} from '@/lib/presentation/labels';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; ledgerPage?: string; auditPage?: string }>;
}) {
  await requireWorkspaceAccess('/admin/audit');
  const params = await searchParams;
  const fallbackPage = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);
  const ledgerPage = Math.max(
    1,
    Number.parseInt(params.ledgerPage ?? String(fallbackPage), 10) || 1,
  );
  const auditPage = Math.max(1, Number.parseInt(params.auditPage ?? String(fallbackPage), 10) || 1);
  const result = await getAdminAuditRows({ page: fallbackPage, ledgerPage, auditPage });

  const reversedIds = new Set(
    result.reversiblePool
      ?.map((row) => row.reverses_entry_id)
      .filter((id): id is string => Boolean(id)) ?? [],
  );

  const reversibleEntries = (result.reversiblePool ?? [])
    .filter((row) => {
      if (row.entry_type === 'reversal' || reversedIds.has(row.id)) return false;
      if (row.user_id === result.currentAdminId) return false;
      const camp = Array.isArray(row.campaigns) ? row.campaigns[0] : row.campaigns;
      return ['active', 'closed'].includes(camp?.status ?? '');
    })
    .map((row) => {
      const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      const camp = Array.isArray(row.campaigns) ? row.campaigns[0] : row.campaigns;
      return {
        id: row.id,
        user_id: row.user_id,
        campaign_id: row.campaign_id,
        entry_type: row.entry_type,
        points_delta: row.points_delta,
        reason: row.reason,
        created_at: row.created_at,
        participantName: prof?.full_name ?? 'Peserta',
        campaignTitle: camp?.title ?? 'Kompetisi Area 3',
      };
    });

  function buildAuditUrl(nextLedgerPage: number, nextAuditPage: number) {
    const query = new URLSearchParams();
    if (nextLedgerPage > 1) query.set('ledgerPage', String(nextLedgerPage));
    if (nextAuditPage > 1) query.set('auditPage', String(nextAuditPage));
    const qs = query.toString();
    return qs ? `/admin/audit?${qs}` : '/admin/audit';
  }

  return (
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Tim & Akses"
        breadcrumbs={[
          { label: 'Beranda', href: '/home' },
          { label: 'Tim & Akses', href: '/admin/participants' },
          { label: 'Jejak Audit & Koreksi Poin' },
        ]}
        title="Jejak Audit & Koreksi Poin Resmi"
        description="Seluruh catatan poin dan log tindakan sensitif disimpan permanen agar riwayat perhitungan tetap transparan. Pembatalan poin menggunakan entri kompensasi tanpa menghapus data lama."
      />

      <ControlSubnav
        items={[
          { label: 'Tim & Hak Akses', href: '/admin/participants', active: false },
          { label: 'Jejak Audit & Koreksi Poin', href: '/admin/audit', active: true },
        ]}
      />

      {result.error ? (
        <StateBanner
          tone="error"
          description={`Data audit atau catatan poin tidak dapat dimuat. ${result.error}`}
        />
      ) : null}

      <details className="group rounded-xl border border-border bg-card shadow-[var(--surface-shadow)]">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-foreground hover:bg-muted/40">
          <span>Koreksi atau Pembatalan Kompensasi Poin (Pengaturan Lanjutan)</span>
          <span className="text-xs font-medium text-primary dark:text-brand-gold group-open:hidden">
            Buka Panel Koreksi
          </span>
          <span className="hidden text-xs font-medium text-muted-foreground group-open:inline">
            Tutup Panel
          </span>
        </summary>
        <div className="border-t border-border/80 p-4">
          <LedgerAdjustmentForm
            profiles={result.profiles}
            campaigns={result.campaigns}
            categories={result.categories}
            reversibleEntries={reversibleEntries}
          />
        </div>
      </details>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Card>
          <CardHeader>
            <CardTitle>
              Catatan Poin Resmi ({result.allLedgerCount ?? result.ledger.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {result.ledger.length > 0 ? (
              <div className="divide-y divide-border/80">
                {result.ledger.map((row) => {
                  const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
                  const camp = Array.isArray(row.campaigns) ? row.campaigns[0] : row.campaigns;
                  const cat = Array.isArray(row.categories) ? row.categories[0] : row.categories;
                  return (
                    <article key={row.id} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={row.entry_type === 'reversal' ? 'destructive' : 'gold'}>
                              {formatLedgerEntryLabel(row.entry_type)}
                            </Badge>
                            <span className="truncate text-sm font-semibold text-foreground">
                              {prof?.full_name ?? 'Peserta'}
                            </span>
                          </div>
                          <p className="text-xs leading-5 text-muted-foreground">
                            {camp?.title ?? 'Kompetisi'}
                            {cat?.name ? ` · ${cat.name}` : ''} · {row.reason}
                          </p>
                          <p className="text-[11px] text-muted-foreground tabular-nums">
                            {formatJakartaDateTime(row.created_at)}
                          </p>
                        </div>
                        <p
                          className={`shrink-0 text-sm font-bold tabular-nums ${
                            row.points_delta > 0 ? 'text-success' : 'text-destructive'
                          }`}
                        >
                          {row.points_delta > 0 ? '+' : ''}
                          {row.points_delta}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={Trophy}
                title="Belum ada catatan poin"
                description="Catatan poin otomatis terbentuk setelah pengajuan peserta disetujui."
              />
            )}
            {result.totalLedgerPages > 1 ? (
              <div className="mt-4 flex items-center justify-between border-t border-border/80 pt-3 text-xs">
                <span className="text-muted-foreground tabular-nums">
                  Halaman {result.ledgerPage} dari {result.totalLedgerPages}
                </span>
                <div className="flex gap-2">
                  {result.ledgerPage > 1 ? (
                    <Link
                      href={buildAuditUrl(result.ledgerPage - 1, result.auditPage)}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      Sebelumnya
                    </Link>
                  ) : null}
                  {result.ledgerPage < result.totalLedgerPages ? (
                    <Link
                      href={buildAuditUrl(result.ledgerPage + 1, result.auditPage)}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      Berikutnya
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              Jejak Audit Sistem ({result.allAuditCount ?? result.audit.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {result.audit.length > 0 ? (
              <div className="divide-y divide-border/80">
                {result.audit.map((row) => {
                  const actor = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
                  const roleLabel =
                    row.actor_role && row.actor_role in ROLE_LABELS
                      ? ROLE_LABELS[row.actor_role as RoleCode]
                      : (row.actor_role ?? 'Sistem');
                  return (
                    <article key={row.id} className="space-y-1 py-3.5 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-foreground">
                          {formatAuditActionLabel(row.action)}
                        </p>
                        <Badge variant="default">{roleLabel}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {actor?.full_name ? `Oleh ${actor.full_name} · ` : ''}Objek:{' '}
                        {formatAuditEntityLabel(row.entity_type)} ·{' '}
                        <span className="tabular-nums">
                          {formatJakartaDateTime(row.created_at)}
                        </span>
                      </p>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={ShieldCheck}
                title="Belum ada jejak audit"
                description="Aktivitas otorisasi dan perubahan administratif akan tampil di sini."
              />
            )}
            {result.totalAuditPages > 1 ? (
              <div className="mt-4 flex items-center justify-between border-t border-border/80 pt-3 text-xs">
                <span className="text-muted-foreground tabular-nums">
                  Halaman {result.auditPage} dari {result.totalAuditPages}
                </span>
                <div className="flex gap-2">
                  {result.auditPage > 1 ? (
                    <Link
                      href={buildAuditUrl(result.ledgerPage, result.auditPage - 1)}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      Sebelumnya
                    </Link>
                  ) : null}
                  {result.auditPage < result.totalAuditPages ? (
                    <Link
                      href={buildAuditUrl(result.ledgerPage, result.auditPage + 1)}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      Berikutnya
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </ContentContainer>
  );
}
