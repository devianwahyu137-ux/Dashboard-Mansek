import {
  ArrowRight,
  BookOpen,
  CheckSquare,
  Compass,
  Gift,
  HelpCircle,
  PlusCircle,
  ShieldCheck,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react';
import Link from 'next/link';

import { ResetOnboardingGuideButton } from '@/components/help/first-use-guide';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ContentContainer } from '@/components/ui/content-container';
import { PageHeader } from '@/components/ui/page-header';
import { requireWorkspaceAccess } from '@/features/auth/server';
import {
  canManageCommandCenter,
  canViewCommandCenter,
  getUniqueRoleCodes,
  isManagementOnlyUser,
  resolveCommandCenterAccessLevel,
  resolveV3LandingRoute,
} from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export default async function GuidebookHelpCenterPage() {
  const user = await requireWorkspaceAccess('/guidebook');
  const roles = getUniqueRoleCodes(user);
  const homeHref = resolveV3LandingRoute(user);
  const hasCc = canViewCommandCenter(user);
  const ccLevel = resolveCommandCenterAccessLevel(user);
  const hasEmployee = roles.includes('EMPLOYEE');
  const canReview = roles.includes('REVIEWER') || roles.includes('ADMIN');
  const isAdmin = canManageCommandCenter(user);
  const isManagement = roles.includes('MANAGEMENT');
  const isMgmtOnly = isManagementOnlyUser(user);

  const shortcuts: Array<{
    title: string;
    description: string;
    href: string;
    cta: string;
    icon: typeof PlusCircle;
  }> = [];

  if (hasEmployee) {
    shortcuts.push({
      title: 'Ajukan Pencapaian Baru',
      description: 'Pilih kategori kompetisi aktif, isi angka/bukti seperlunya, lalu kirim.',
      href: '/employee/submissions/new',
      cta: 'Buka Form Pengajuan',
      icon: PlusCircle,
    });
    shortcuts.push({
      title: 'Klasemen & Poin Terverifikasi',
      description: 'Pantau peringkat wilayah Anda serta progres menuju syarat reward.',
      href: '/employee/leaderboard',
      cta: 'Lihat Klasemen',
      icon: Trophy,
    });
  }

  if (canReview) {
    shortcuts.push({
      title: 'Antrean Verifikasi Peninjau',
      description: 'Periksa rincian bukti peserta, lalu putuskan Setujui, Revisi, atau Tolak.',
      href: '/reviewer/queue',
      cta: 'Buka Antrean Review',
      icon: CheckSquare,
    });
  }

  if (hasCc) {
    shortcuts.push({
      title: 'Command Center (Matriks & Agenda)',
      description: isMgmtOnly
        ? 'Pantau progres wilayah, 4 KPI utama, dan jadwal SKB 3 Menteri (baca-saja).'
        : 'Perbarui status cakupan kegiatan, angka KPI wilayah, atau kelola Radar WIB.',
      href: '/command-center',
      cta: 'Buka Command Center',
      icon: Compass,
    });
  }

  if (isAdmin) {
    shortcuts.push({
      title: 'Konfigurasi Kompetisi & Peserta',
      description: 'Atur kompetisi, aturan poin, hak akses PIC Command Center, dan reward.',
      href: '/admin/campaigns',
      cta: 'Kelola Kompetisi',
      icon: SlidersHorizontal,
    });
  }

  if (isManagement) {
    shortcuts.push({
      title: 'Ringkasan Eksekutif & Laporan CSV',
      description: 'Tinjau partisipasi lintas wilayah dan unduh laporan CSV tervalidasi.',
      href: isAdmin ? '/admin/reports' : '/management/reports',
      cta: 'Buka Laporan',
      icon: Gift,
    });
  }

  return (
    <ContentContainer variant="dashboard" className="space-y-6">
      <PageHeader
        eyebrow="Pusat Bantuan"
        breadcrumbs={[{ label: 'Beranda', href: homeHref }, { label: 'Pusat Bantuan & Panduan' }]}
        title="Pusat Bantuan & Guidebook AREA 3"
        description="Panduan ringkas berbahasa Indonesia untuk menggunakan Command Center dan Gamification tanpa kebingungan istilah teknis."
        actions={<ResetOnboardingGuideButton userId={user.id} />}
      />

      {/* Permission-Aware Shortcuts */}
      <section aria-labelledby="shortcuts-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="shortcuts-heading" className="text-base font-semibold text-foreground">
            Jalan Pintas Sesuai Hak Akun Anda
          </h2>
          <Badge variant="navy">
            {ccLevel === 'manager'
              ? 'Admin Penuh'
              : ccLevel === 'pic'
                ? 'PIC Operasional'
                : isMgmtOnly
                  ? 'Manajemen Baca-Saja'
                  : 'Pengguna AREA 3'}
          </Badge>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {shortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.href} className="flex flex-col justify-between">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Icon
                      className="h-4 w-4 text-primary dark:text-brand-gold"
                      aria-hidden="true"
                    />
                    <span>{item.title}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col justify-between space-y-3 pt-0">
                  <p className="text-xs leading-5 text-muted-foreground">{item.description}</p>
                  <Link
                    href={item.href}
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <span>{item.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Two-Module Explanation + Origin of Verified Points */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Compass className="h-4 w-4 text-primary dark:text-brand-gold" aria-hidden="true" />
              <span>Apa Fungsi Command Center?</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs leading-5 text-muted-foreground">
            <p>
              <strong className="text-foreground">Command Center</strong> memantau operasional
              harian Area 3 di 5 cakupan (<strong className="text-foreground">Jabar Juara</strong>,{' '}
              <strong className="text-foreground">Jateng DIY</strong>,{' '}
              <strong className="text-foreground">Kalimantan</strong>,{' '}
              <strong className="text-foreground">Buddy</strong>, dan{' '}
              <strong className="text-foreground">Area 3</strong>):
            </p>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                <strong>Matriks Kegiatan:</strong> Gunakan 6 status operasional (N/A, Open,
                Menunggu, Revisi, Disetujui, Historis Done) untuk memperbarui progres antar wilayah.
              </li>
              <li>
                <strong>Performance Monitor 4 KPI:</strong> Menghitung Pre Eligible Margin (total
                aktual / target × 100%) serta rata-rata 3 wilayah untuk Mass to Pareto, Dormant
                Activation, dan DayTrade.
              </li>
              <li>
                <strong>Deadline Radar (WIB):</strong> Kalender bulanan/mingguan dengan libur
                nasional SKB 3 Menteri 2026–2027, jadwal rutin, dan pengingat H-n.
              </li>
            </ul>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-brand-success" aria-hidden="true" />
              <span>Apa Fungsi Gamification &amp; Dari Mana Poin Berasal?</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs leading-5 text-muted-foreground">
            <p>
              <strong className="text-foreground">Gamification</strong> adalah jalur kompetisi dan
              penghargaan karyawan Area 3.{' '}
              <strong className="text-foreground">
                Command Center tidak pernah otomatis menambah poin
              </strong>
              .
            </p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>
                <strong className="text-foreground">Pengajuan:</strong> Karyawan memilih aktivitas
                di kompetisi aktif lalu melampirkan keterangan/referensi bukti.
              </li>
              <li>
                <strong className="text-foreground">Verifikasi:</strong> Reviewer wilayah meninjau
                bukti (peninjau tidak bisa menyetujui pengajuannya sendiri).
              </li>
              <li>
                <strong className="text-foreground">Point Ledger:</strong> Setelah disetujui, sistem
                mencatat poin permanen di buku besar poin yang langsung memperbarui Klasemen &amp;
                kelayakan Reward.
              </li>
            </ol>
          </CardContent>
        </Card>
      </div>

      {/* Role Workflows */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <HelpCircle className="h-4 w-4 text-primary dark:text-brand-gold" aria-hidden="true" />
            <span>Panduan Praktis per Peran (Untuk Pengguna Non-Teknis)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border border-border bg-elevated/55 p-3.5 text-xs">
            <p className="font-semibold text-foreground">Karyawan (Employee)</p>
            <p className="mt-1 leading-5 text-muted-foreground">
              Tekan tombol biru <strong>Ajukan Pencapaian</strong> → pilih kategori → isi
              jumlah/bukti yang diminta → pantau status pada menu Aktivitas Saya.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-elevated/55 p-3.5 text-xs">
            <p className="font-semibold text-foreground">Peninjau (Reviewer)</p>
            <p className="mt-1 leading-5 text-muted-foreground">
              Buka <strong>Antrean Review</strong> → klik item peserta → periksa referensi bukti dan
              estimasi poin → pilih Setujui, Minta Revisi, atau Tolak.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-elevated/55 p-3.5 text-xs">
            <p className="font-semibold text-foreground">PIC Wilayah &amp; Admin</p>
            <p className="mt-1 leading-5 text-muted-foreground">
              Buka <strong>Command Center</strong> → klik pill status wilayah pada tab Kegiatan
              untuk update progres, atau klik kartu wilayah di tab Performa untuk memperbarui KPI.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Visual Walkthrough Using Real App Screenshots */}
      {hasCc ? (
        <section aria-labelledby="visual-guide-heading" className="space-y-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-primary dark:text-brand-gold" aria-hidden="true" />
            <h2 id="visual-guide-heading" className="text-base font-semibold text-foreground">
              Panduan Visual Tampilan Command Center
            </h2>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element -- Static local help screenshot */}
              <img
                src="/help/cc-matrix.png"
                alt="Cuplikan tampilan Mission Control Matrix Command Center"
                width={1440}
                height={900}
                loading="lazy"
                className="aspect-video w-full border-b border-border object-cover object-top"
              />
              <CardContent className="space-y-1 pt-3 text-xs">
                <p className="font-semibold text-foreground">1. Mission Control Matrix</p>
                <p className="leading-5 text-muted-foreground">
                  Klik sel status wilayah untuk memperbarui catatan atau bukti. Gunakan Mode Urut
                  Prioritas bila perlu menata urutan teratas.
                </p>
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element -- Static local help screenshot */}
              <img
                src="/help/cc-performa.png"
                alt="Cuplikan tampilan Performance Monitor 4 KPI Command Center"
                width={1440}
                height={900}
                loading="lazy"
                className="aspect-video w-full border-b border-border object-cover object-top"
              />
              <CardContent className="space-y-1 pt-3 text-xs">
                <p className="font-semibold text-foreground">2. Performance Monitor 4 KPI</p>
                <p className="leading-5 text-muted-foreground">
                  Klik tombol Edit pada kartu KPI untuk memperbarui angka aktual wilayah, catat
                  rekap bulanan, atau ekspor JSON.
                </p>
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element -- Static local help screenshot */}
              <img
                src="/help/cc-radar.png"
                alt="Cuplikan tampilan Deadline Radar dan Kalender SKB 3 Menteri"
                width={1440}
                height={900}
                loading="lazy"
                className="aspect-video w-full border-b border-border object-cover object-top"
              />
              <CardContent className="space-y-1 pt-3 text-xs">
                <p className="font-semibold text-foreground">3. Deadline Radar &amp; Agenda WIB</p>
                <p className="leading-5 text-muted-foreground">
                  Menampilkan tanggal libur nasional SKB 3 Menteri, agenda rutin, pengingat H-n,
                  serta arsip Radar yang dapat dipulihkan.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>
      ) : null}
    </ContentContainer>
  );
}
