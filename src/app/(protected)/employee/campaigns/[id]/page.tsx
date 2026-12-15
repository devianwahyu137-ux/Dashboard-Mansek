import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import { getEmployeeCampaign, getSubmissionOptions } from '@/features/employee/server';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireWorkspaceAccess('/employee/campaigns');
  const { id } = await params;
  const [campaignResult, options] = await Promise.all([
    getEmployeeCampaign(id),
    getSubmissionOptions(id),
  ]);

  if (campaignResult.error || !campaignResult.data) {
    return (
      <div
        className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        role="alert"
      >
        Campaign tidak tersedia. {campaignResult.error ?? 'Tidak ditemukan.'}
      </div>
    );
  }
  const campaign = campaignResult.data;

  return (
    <div>
      <PageHeader
        eyebrow="Detail Campaign"
        breadcrumbs={[
          { label: 'Ringkasan', href: '/employee' },
          { label: 'Campaign', href: '/employee/campaigns' },
          { label: campaign.code },
        ]}
        title={campaign.title}
        description={campaign.description}
        status={
          campaign.status === 'active'
            ? 'Aktif'
            : campaign.status === 'finalized'
              ? 'Difinalisasi'
              : 'Ditutup'
        }
        actions={
          campaign.status === 'active' ? (
            <Link
              href={`/employee/submissions/new?campaign=${campaign.id}`}
              className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
            >
              Ajukan Pencapaian
            </Link>
          ) : null
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Petunjuk Partisipasi</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm leading-6 text-muted-foreground">
              <p>{campaign.description || 'Ikuti ketentuan aktivitas dan batas waktu WIB.'}</p>
              {campaign.is_placeholder_demo ? (
                <p className="rounded-md border border-brand-gold/40 bg-accent px-3 py-2 text-accent-foreground">
                  Semua aturan pada campaign ini adalah data demonstrasi sintetis dan belum
                  merupakan kebijakan resmi.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Aktivitas &amp; Aturan Poin Tersedia</CardTitle>
            </CardHeader>
            <CardContent>
              {options.activities.length ? (
                <div className="divide-y divide-border">
                  {options.activities.map((activity) => {
                    const category = Array.isArray(activity.categories)
                      ? activity.categories[0]
                      : activity.categories;
                    const rule = activity.point_rules.filter((item) => item.is_active)[0];
                    return (
                      <div key={activity.id} className="py-4 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <Badge variant="gold">{category?.name ?? 'Kategori'}</Badge>
                            <h3 className="mt-2 font-semibold">{activity.name}</h3>
                          </div>
                          {rule ? (
                            <span className="font-mono text-sm font-semibold tabular-nums">
                              {rule.base_points}–{rule.max_points} poin
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-2 text-sm text-muted-foreground">{activity.description}</p>
                        {rule ? (
                          <p className="mt-1.5 text-xs text-muted-foreground">
                            Aturan: {rule.rule_name} ({rule.rule_type ?? rule.scoring_mode})
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Belum ada aktivitas aktif pada campaign ini.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <aside>
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2">
              <CardTitle>Jadwal &amp; Kelayakan</CardTitle>
              <StatusBadge status={campaign.status} />
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Mulai (WIB)</p>
                <p className="mt-1 font-mono text-xs">
                  {formatJakartaDateTime(campaign.starts_at)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Berakhir (WIB)</p>
                <p className="mt-1 font-mono text-xs">{formatJakartaDateTime(campaign.ends_at)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Batas Pengajuan (WIB)</p>
                <p className="mt-1 font-mono text-xs font-semibold">
                  {formatJakartaDateTime(campaign.submission_deadline_at)}
                </p>
              </div>
              {campaign.review_deadline_at ? (
                <div>
                  <p className="text-xs text-muted-foreground">Batas Review (WIB)</p>
                  <p className="mt-1 font-mono text-xs">
                    {formatJakartaDateTime(campaign.review_deadline_at)}
                  </p>
                </div>
              ) : null}
              <div>
                <p className="text-xs text-muted-foreground">Kelayakan</p>
                <p className="mt-1">
                  {campaign.eligibility_mode === 'open_all'
                    ? 'Terbuka untuk seluruh peserta aktif'
                    : 'Peserta terdaftar saja'}
                </p>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
