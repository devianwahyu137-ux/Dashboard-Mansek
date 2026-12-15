import { CalendarClock, ClipboardCheck } from 'lucide-react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getEmployeeCampaigns, type CampaignRow } from '@/features/employee/server';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

function CampaignGrid({ campaigns }: { campaigns: CampaignRow[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {campaigns.map((campaign) => (
        <Card key={campaign.id} className="flex flex-col justify-between min-w-0">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono text-[11px] text-muted-foreground">{campaign.code}</p>
                <CardTitle className="mt-1 text-base">{campaign.title}</CardTitle>
              </div>
              <StatusBadge status={campaign.status} />
            </div>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between space-y-4">
            <div className="space-y-3">
              <p className="line-clamp-3 text-sm leading-6 text-muted-foreground">
                {campaign.description || 'Belum ada deskripsi campaign.'}
              </p>
              <div className="space-y-1.5 rounded-md border border-border bg-muted/35 p-3 text-xs text-muted-foreground">
                <p className="flex items-center gap-1.5 font-medium text-foreground">
                  <CalendarClock className="h-3.5 w-3.5 text-brand-gold shrink-0" />
                  <span>
                    {formatJakartaDateOnly(campaign.starts_at)} –{' '}
                    {formatJakartaDateOnly(campaign.ends_at)}
                  </span>
                </p>
                <p>Batas pengajuan: {formatJakartaDateTime(campaign.submission_deadline_at)}</p>
                <p>
                  Kelayakan:{' '}
                  {campaign.eligibility_mode === 'open_all'
                    ? 'Seluruh peserta aktif Area 3'
                    : 'Peserta terdaftar khusus'}
                </p>
              </div>
              {campaign.is_placeholder_demo ? (
                <Badge variant="gold">Aturan Demonstrasi Sintetis</Badge>
              ) : null}
            </div>

            <div className="flex gap-2 pt-2">
              <Link
                href={`/employee/campaigns/${campaign.id}`}
                className="inline-flex min-h-11 flex-1 items-center justify-center rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-muted"
              >
                Lihat Detail
              </Link>
              {campaign.status === 'active' ? (
                <Link
                  href={`/employee/submissions/new?campaign=${campaign.id}`}
                  className="inline-flex min-h-11 flex-1 items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground"
                >
                  Ajukan
                </Link>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default async function CampaignsPage() {
  await requireWorkspaceAccess('/employee/campaigns');
  const result = await getEmployeeCampaigns();

  const activeCampaigns = result.data.filter((c) => c.status === 'active');
  const pastCampaigns = result.data.filter((c) => c.status !== 'active');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Campaign"
        breadcrumbs={[{ label: 'Ringkasan', href: '/employee' }, { label: 'Campaign' }]}
        title="Campaign AREA 3"
        description="Lihat periode WIB, kelayakan peserta, kategori aktivitas, dan aturan poin yang berlaku."
      />

      {result.error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          Campaign tidak dapat dimuat. {result.error}
        </div>
      ) : null}

      {result.data.length ? (
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Campaign Aktif ({activeCampaigns.length})
            </h2>
            {activeCampaigns.length ? (
              <CampaignGrid campaigns={activeCampaigns} />
            ) : (
              <p className="rounded-md border border-border bg-card p-6 text-sm text-muted-foreground">
                Saat ini belum ada campaign berstatus aktif.
              </p>
            )}
          </section>

          {pastCampaigns.length ? (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Selesai &amp; Difinalisasi ({pastCampaigns.length})
              </h2>
              <CampaignGrid campaigns={pastCampaigns} />
            </section>
          ) : null}
        </div>
      ) : (
        <EmptyState
          icon={ClipboardCheck}
          title="Belum ada campaign"
          description="Campaign aktif atau selesai akan tampil setelah data tersedia pada database."
        />
      )}
    </div>
  );
}
