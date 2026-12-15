import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { LedgerAdjustmentForm } from '@/features/governance/components/audit-controls';
import { getAdminAuditRows } from '@/features/governance/server';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function AdminAuditPage() {
  await requireWorkspaceAccess('/admin/audit');
  const result = await getAdminAuditRows();

  const reversedIds = new Set(
    result.ledger.map((row) => row.reverses_entry_id).filter((id): id is string => Boolean(id)),
  );
  const reversibleEntries = result.ledger.filter(
    (row) => row.entry_type !== 'reversal' && !reversedIds.has(row.id),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Audit & Ledger"
        breadcrumbs={[{ label: 'Ringkasan', href: '/admin' }, { label: 'Audit & Ledger' }]}
        title="Jejak Administrasi &amp; Koreksi Point Ledger"
        description="Point Ledger dan Audit Log bersifat immutable append-only. Koreksi dilakukan melalui entri adjustment atau reversal kompensasi."
      />

      {result.error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          Audit atau ledger tidak dapat dimuat. {result.error}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Penyesuaian atau Reversal Point Ledger Terkontrol</CardTitle>
        </CardHeader>
        <CardContent>
          <LedgerAdjustmentForm
            profiles={result.profiles}
            campaigns={result.campaigns}
            categories={result.categories}
            reversibleEntries={reversibleEntries}
          />
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Riwayat Point Ledger ({result.ledger.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {result.ledger.length ? (
              <div className="divide-y divide-border">
                {result.ledger.map((row) => {
                  const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
                  const camp = Array.isArray(row.campaigns) ? row.campaigns[0] : row.campaigns;
                  return (
                    <article key={row.id} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={row.entry_type === 'reversal' ? 'destructive' : 'gold'}>
                              {row.entry_type}
                            </Badge>
                            <span className="text-sm font-medium truncate">
                              {prof?.full_name ?? row.user_id}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {camp?.title ?? row.campaign_id} · {row.reason}
                          </p>
                          <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                            {formatJakartaDateTime(row.created_at)}
                          </p>
                        </div>
                        <p
                          className={`font-mono text-sm font-semibold tabular-nums shrink-0 ${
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
              <p className="text-sm text-muted-foreground">Belum ada ledger entry.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Audit Log ({result.audit.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {result.audit.length ? (
              <div className="divide-y divide-border">
                {result.audit.map((row) => (
                  <article key={row.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{row.action}</p>
                      <Badge variant="default">{row.actor_role ?? 'SYSTEM'}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Entity: <span className="font-mono">{row.entity_type}</span> ·{' '}
                      {formatJakartaDateTime(row.created_at)}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Belum ada audit log.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
