import { ClipboardList, Layers, PlusCircle, SlidersHorizontal, Users } from 'lucide-react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { ControlSubnav } from '@/components/layout/control-subnav';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StateBanner } from '@/components/ui/state-banner';
import { StatusBadge } from '@/components/ui/status-badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { requireWorkspaceAccess } from '@/features/auth/server';
import {
  ActivityRuleRowActions,
  CampaignPreviewAndStatusControls,
  CreateActivityRuleForm,
  CreateCampaignForm,
  CreateCategoryForm,
  EditDraftCampaignForm,
  EnrollParticipantForm,
} from '@/features/governance/components/campaign-controls';
import { getAdminCampaigns } from '@/features/governance/server';
import {
  formatEligibilityModeLabel,
  formatEligibilityStatusLabel,
  formatRuleTypeLabel,
} from '@/lib/presentation/labels';
import { formatJakartaDateOnly, formatJakartaDateTime } from '@/lib/time/jakarta';

export const dynamic = 'force-dynamic';

export default async function AdminCampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireWorkspaceAccess('/admin/campaigns');
  const params = await searchParams;
  const result = await getAdminCampaigns();

  const defaultTab =
    params.tab === 'create' || params.tab === 'rules' || params.tab === 'categories'
      ? params.tab
      : 'list';

  return (
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Program & Reward"
        breadcrumbs={[{ label: 'Beranda', href: '/home' }, { label: 'Program & Reward' }]}
        title="Program & Aturan Poin"
        description="Atur periode kompetisi, aktivitas & aturan poin, pratinjau sebelum aktivasi, serta kepesertaan tanpa menyentuh kode."
        actions={
          <Link href="/admin/rewards" className={buttonVariants({ variant: 'outline' })}>
            Kelola Reward &amp; Distribusi
          </Link>
        }
      />

      <ControlSubnav
        items={[
          { label: 'Daftar Program & Aturan', href: '/admin/campaigns', active: true },
          { label: 'Reward & Distribusi', href: '/admin/rewards', active: false },
        ]}
      />

      {result.error ? (
        <StateBanner
          tone="error"
          description={`Data kompetisi tidak dapat dimuat. ${result.error}`}
        />
      ) : null}

      <Tabs defaultValue={defaultTab} className="space-y-5">
        <TabsList aria-label="Bagian pengelolaan kompetisi">
          <TabsTrigger value="list">
            <ClipboardList className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Daftar &amp; Aktivasi ({result.data.length})
          </TabsTrigger>
          <TabsTrigger value="create">
            <PlusCircle className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Buat Kompetisi Baru
          </TabsTrigger>
          <TabsTrigger value="rules">
            <Layers className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Aktivitas &amp; Aturan ({result.activities.length})
          </TabsTrigger>
          <TabsTrigger value="categories">
            <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Kategori &amp; Kepesertaan
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: Campaign Lifecycle & Preview */}
        <TabsContent value="list" className="space-y-4">
          {result.data.length > 0 ? (
            <div className="space-y-4">
              {result.data.map((campaign) => {
                const campaignActivities = result.activities
                  .filter((act) => act.campaign_id === campaign.id)
                  .map((act) => {
                    const cat = Array.isArray(act.categories) ? act.categories[0] : act.categories;
                    const rules = result.pointRules.filter((r) => r.activity_id === act.id);
                    const activeRule = rules.find((r) => r.is_active) ?? rules[0];
                    return {
                      name: act.name,
                      categoryName: cat?.name ?? 'Kategori',
                      ruleSummary: activeRule
                        ? `${formatRuleTypeLabel(activeRule.rule_type)} (${activeRule.base_points}–${activeRule.max_points} poin · v${activeRule.version})`
                        : 'Aturan default',
                    };
                  });

                const enrolledCount = result.enrollments.filter(
                  (e) => e.campaign_id === campaign.id && e.eligibility_status === 'eligible',
                ).length;

                return (
                  <Card key={campaign.id}>
                    <CardContent className="p-5 sm:p-6">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-semibold text-foreground">
                              {campaign.title}
                            </h2>
                            <StatusBadge status={campaign.status} />
                            {campaign.is_placeholder_demo ? (
                              <Badge variant="gold">Demo Sintetis</Badge>
                            ) : null}
                          </div>
                          <p className="text-sm leading-6 text-muted-foreground">
                            {campaign.description || 'Belum ada deskripsi kompetisi.'}
                          </p>
                          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                            <span>
                              Periode:{' '}
                              <strong className="text-foreground">
                                {formatJakartaDateOnly(campaign.starts_at)} –{' '}
                                {formatJakartaDateOnly(campaign.ends_at)}
                              </strong>
                            </span>
                            <span>
                              Batas klaim:{' '}
                              <strong className="text-foreground">
                                {formatJakartaDateTime(campaign.submission_deadline_at)}
                              </strong>
                            </span>
                            <span>
                              Kepesertaan:{' '}
                              <strong className="text-foreground">
                                {formatEligibilityModeLabel(campaign.eligibility_mode)}
                              </strong>
                              {enrolledCount > 0 ? ` (${enrolledCount} terdaftar khusus)` : ''}
                            </span>
                            <span>
                              Aktivitas:{' '}
                              <strong className="text-foreground">
                                {campaignActivities.length} kegiatan
                              </strong>
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0">
                          <CampaignPreviewAndStatusControls
                            campaign={campaign}
                            activitySummary={campaignActivities}
                          />
                        </div>
                      </div>

                      <EditDraftCampaignForm campaign={campaign} />
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="Belum ada kompetisi"
              description="Gunakan tab Buat Kompetisi Baru untuk menyusun program pertama."
            />
          )}
        </TabsContent>

        {/* TAB 2: Guided New Campaign Builder */}
        <TabsContent value="create">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)] xl:items-start">
            <Card>
              <CardHeader>
                <CardTitle>Buat Draf Kompetisi Baru</CardTitle>
              </CardHeader>
              <CardContent>
                <CreateCampaignForm />
              </CardContent>
            </Card>
            <Card className="bg-elevated/40">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Panduan Siklus Kompetisi</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs leading-6 text-muted-foreground">
                <p>
                  <strong className="text-foreground">1. Draf:</strong> Susun nama, periode WIB,
                  serta lengkapi aktivitas dan aturan poin sebelum dibuka.
                </p>
                <p>
                  <strong className="text-foreground">2. Aktif:</strong> Peserta yang memenuhi
                  syarat langsung dapat mengirim klaim sesuai tenggat waktu pengajuan.
                </p>
                <p>
                  <strong className="text-foreground">3. Finalisasi:</strong> Setelah review
                  selesai, finalisasi mengunci peringkat akhir untuk dasar penetapan reward.
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 3: Activities & Point Rules (Templates + Versioning + Simulator) */}
        <TabsContent value="rules" className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] xl:items-start">
            <Card>
              <CardHeader>
                <CardTitle>Tambah Aktivitas &amp; Aturan Poin</CardTitle>
              </CardHeader>
              <CardContent>
                <CreateActivityRuleForm campaigns={result.data} categories={result.categories} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Aktivitas &amp; Riwayat Versi ({result.activities.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {result.activities.length > 0 ? (
                  <div className="divide-y divide-border/80">
                    {result.activities.map((act) => {
                      const cat = Array.isArray(act.categories)
                        ? act.categories[0]
                        : act.categories;
                      const camp = Array.isArray(act.campaigns) ? act.campaigns[0] : act.campaigns;
                      const rules = result.pointRules.filter((r) => r.activity_id === act.id);
                      const latestRule = rules.find((r) => r.is_active) ?? rules[0];

                      return (
                        <div key={act.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-semibold text-foreground">{act.name}</p>
                                <StatusBadge status={act.is_active ? 'active' : 'paused'} />
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {camp?.title ?? 'Kompetisi'} · {cat?.name ?? 'Kategori'}
                              </p>
                              {latestRule ? (
                                <p className="text-xs text-muted-foreground">
                                  {formatRuleTypeLabel(latestRule.rule_type)} ·{' '}
                                  <strong className="text-foreground">
                                    {latestRule.base_points}–{latestRule.max_points} poin
                                  </strong>{' '}
                                  · Versi v{latestRule.version}
                                  {rules.length > 1 ? ` (${rules.length} versi tercatat)` : ''}
                                </p>
                              ) : null}
                            </div>
                          </div>

                          <ActivityRuleRowActions
                            activityId={act.id}
                            activityName={act.name}
                            isActive={act.is_active}
                            campaignStatus={camp?.status}
                            latestRule={
                              latestRule
                                ? {
                                    version: latestRule.version,
                                    rule_name: latestRule.rule_name,
                                    rule_type: latestRule.rule_type,
                                    rounding_mode: latestRule.rounding_mode,
                                    base_points: latestRule.base_points,
                                    max_points: latestRule.max_points,
                                    max_claim_quantity: latestRule.max_claim_quantity,
                                    claim_frequency_limit: latestRule.claim_frequency_limit,
                                    rule_config: latestRule.rule_config as Record<
                                      string,
                                      unknown
                                    > | null,
                                  }
                                : undefined
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    icon={Layers}
                    title="Belum ada aktivitas"
                    description="Pilih salah satu template demo atau isi formulir di samping."
                  />
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 4: Categories & Dedicated Enrollment */}
        <TabsContent value="categories" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
            <Card>
              <CardHeader>
                <CardTitle>Kategori Terkonfigurasi ({result.categories.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  {result.categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-elevated px-3.5 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">{cat.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{cat.description}</p>
                      </div>
                      <Badge variant={cat.is_submittable ? 'gold' : 'default'}>
                        {cat.is_submittable ? 'Dapat Diajukan' : 'Agregasi Otomatis'}
                      </Badge>
                    </div>
                  ))}
                </div>
                <div className="border-t border-border/80 pt-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    Tambah Kategori Baru
                  </p>
                  <CreateCategoryForm />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Pengecualian &amp; Kepesertaan Khusus ({result.enrollments.length})</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <p className="text-xs leading-5 text-muted-foreground">
                  Untuk kompetisi berjenis Terbatas atau pengecualian peserta pada kompetisi
                  Terbuka.
                </p>
                <EnrollParticipantForm campaigns={result.data} profiles={result.profiles} />

                {result.enrollments.length > 0 ? (
                  <div className="divide-y divide-border/80 border-t border-border/80 pt-3">
                    {result.enrollments.slice(0, 12).map((enr) => {
                      const prof = Array.isArray(enr.profiles) ? enr.profiles[0] : enr.profiles;
                      const reg = Array.isArray(enr.regions) ? enr.regions[0] : enr.regions;
                      return (
                        <div
                          key={enr.id}
                          className="flex items-center justify-between gap-2 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">
                              {prof?.full_name ?? 'Peserta'}
                            </p>
                            <p className="text-muted-foreground">{reg?.name ?? 'Wilayah'}</p>
                          </div>
                          <Badge
                            variant={enr.eligibility_status === 'eligible' ? 'success' : 'default'}
                          >
                            {formatEligibilityStatusLabel(enr.eligibility_status)}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </ContentContainer>
  );
}
