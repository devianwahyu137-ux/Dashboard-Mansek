import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { requireWorkspaceAccess } from '@/features/auth/server';
import {
  CampaignStatusControls,
  CreateActivityRuleForm,
  CreateCampaignForm,
  CreateCategoryForm,
  EditDraftCampaignForm,
  EnrollParticipantForm,
} from '@/features/governance/components/campaign-controls';
import { getAdminCampaigns } from '@/features/governance/server';
import { formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function AdminCampaignsPage() {
  await requireWorkspaceAccess('/admin/campaigns');
  const result = await getAdminCampaigns();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Campaign Management"
        breadcrumbs={[{ label: 'Ringkasan', href: '/admin' }, { label: 'Campaign & Aturan' }]}
        title="Campaign, Kategori &amp; Aturan Poin"
        description="Kelola siklus hidup campaign, konfigurasi kategori tanpa ubah kode, aktivitas dan aturan poin aman, serta kepesertaan."
      />

      {result.error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          Data campaign tidak dapat dimuat. {result.error}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card>
          <CardHeader>
            <CardTitle>Daftar Campaign ({result.data.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {result.data.length ? (
              <div className="divide-y divide-border">
                {result.data.map((campaign) => (
                  <article key={campaign.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-semibold">{campaign.title}</h2>
                          <StatusBadge status={campaign.status} />
                          {campaign.is_placeholder_demo ? <Badge variant="gold">Demo</Badge> : null}
                        </div>
                        <p className="mt-1 font-mono text-xs text-muted-foreground">
                          {campaign.code}
                        </p>
                        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                          {campaign.description}
                        </p>
                        <p className="mt-2 font-mono text-xs text-muted-foreground">
                          Pengajuan: {formatJakartaDateTime(campaign.submission_deadline_at)} ·
                          Review:{' '}
                          {campaign.review_deadline_at
                            ? formatJakartaDateTime(campaign.review_deadline_at)
                            : 'Belum ditetapkan'}
                        </p>
                      </div>
                      <CampaignStatusControls campaignId={campaign.id} status={campaign.status} />
                    </div>
                    <EditDraftCampaignForm campaign={campaign} />
                  </article>
                ))}
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Belum ada campaign pada database.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Buat Campaign Baru</CardTitle>
            </CardHeader>
            <CardContent>
              <CreateCampaignForm />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Kategori Terkonfigurasi ({result.categories.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {result.categories.map((cat) => (
                  <Badge key={cat.id} variant={cat.is_active ? 'gold' : 'default'}>
                    {cat.name}
                  </Badge>
                ))}
              </div>
              <CreateCategoryForm />
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Konfigurasi Aktivitas &amp; Aturan Poin</CardTitle>
          </CardHeader>
          <CardContent>
            <CreateActivityRuleForm campaigns={result.data} categories={result.categories} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Aktivitas &amp; Aturan Aktif ({result.activities.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {result.activities.length ? (
              <div className="divide-y divide-border max-h-72 overflow-y-auto pr-1">
                {result.activities.map((act) => {
                  const cat = Array.isArray(act.categories) ? act.categories[0] : act.categories;
                  const camp = Array.isArray(act.campaigns) ? act.campaigns[0] : act.campaigns;
                  const rules = result.pointRules.filter((r) => r.activity_id === act.id);
                  const latestRule = rules[0];
                  return (
                    <div key={act.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{act.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {camp?.title ?? 'Campaign'} · {cat?.name ?? 'Kategori'} ·{' '}
                            <span className="font-mono">{act.code}</span>
                          </p>
                        </div>
                        {latestRule ? (
                          <Badge variant="gold">
                            {latestRule.base_points}–{latestRule.max_points} poin (v
                            {latestRule.version})
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Belum ada aktivitas terkonfigurasi.</p>
            )}

            <div className="border-t border-border pt-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Kelola Kepesertaan Campaign
              </p>
              <EnrollParticipantForm campaigns={result.data} profiles={result.profiles} />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
