import { CheckCircle2, MapPin, ShieldCheck, Trophy } from 'lucide-react';
import { redirect } from 'next/navigation';

import { LoginArenaIllustration } from '@/components/arena/illustrations';
import { TeamBannerArtwork } from '@/components/arena/team-banner-artwork';
import { AmbientBackdrop } from '@/components/layout/ambient-backdrop';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { LoginForm } from '@/features/auth/components/login-form';
import { getSessionUser } from '@/features/auth/server';
import { isLocalTeamBannerAvailable } from '@/lib/assets/team-banner';
import {
  canAccessUserRoute,
  resolveV3LandingRoute,
  sanitizeInternalNextPath,
} from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const resolvedParams = await searchParams;
  const safeNext = sanitizeInternalNextPath(resolvedParams.next) ?? undefined;

  const user = await getSessionUser();
  if (user) {
    const destination =
      safeNext && canAccessUserRoute(user, safeNext) ? safeNext : resolveV3LandingRoute(user);
    redirect(destination);
  }
  const hasTeamBanner = isLocalTeamBannerAvailable();

  return (
    <div className="relative flex min-h-screen flex-col bg-background text-foreground">
      <AmbientBackdrop variant="auth" />
      <header className="relative z-10 border-b border-border/80 bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-gold/40 bg-brand-navy text-xs font-bold tracking-wider text-brand-gold">
              A3
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-tight">
                AREA 3 — Performance &amp; Rewards Hub
              </p>
              <p className="truncate text-xs text-muted-foreground">
                One Team. One Challenge. One Achievement.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-md border border-brand-gold/40 bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-foreground sm:inline-flex">
              Demo Sintetis
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-6 sm:px-8 lg:py-10">
        <div className="grid w-full max-w-5xl gap-7 md:grid-cols-[1.08fr_0.92fr] md:items-center">
          {/* Mobile keeps form compact first without pushing oversized hero illustration above inputs */}
          <section
            aria-labelledby="login-arena-title"
            className="relative order-2 overflow-hidden rounded-2xl border border-[#1B3E5D]/40 bg-gradient-to-br from-[#10273D] via-[#153450] to-[#1B3E5D] p-5 text-[#F7F5F0] shadow-[var(--surface-shadow-md)] dark:border-border dark:bg-card md:order-1 sm:p-7"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-brand-gold"
            />

            <div className="flex items-start justify-between gap-4">
              <div className="space-y-3">
                <span className="inline-flex items-center rounded-full border border-[#C9A66B]/45 bg-[#C9A66B]/15 px-3 py-1 text-xs font-medium text-[#EFE1C3]">
                  AREA 3 Integrated Workspace
                </span>
                <h1
                  id="login-arena-title"
                  className="text-[24px] leading-[1.2] font-semibold tracking-[-0.02em] text-white sm:text-[30px]"
                >
                  Satu Tim. Satu Tantangan. Satu Pencapaian.
                </h1>
              </div>
              <LoginArenaIllustration className="hidden shrink-0 sm:block lg:max-w-[170px]" />
            </div>

            <p className="mt-3 text-sm leading-6 text-[#F7F5F0]/80">
              Kelola eksekusi harian wilayah lewat Command Center, ajukan pencapaian, dan pantau
              poin serta klasemen resmi dalam satu portal terpadu.
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 rounded-xl border border-white/15 bg-white/6 p-3.5">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#E6CE9E]">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cakupan Region</span>
                </div>
                <p className="text-sm font-medium text-white">
                  Jabar Juara · Jateng DIY · Kalimantan
                </p>
              </div>
              <div className="space-y-1 rounded-xl border border-white/15 bg-white/6 p-3.5">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5ED1B6]">
                  <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pilar Pencapaian</span>
                </div>
                <p className="text-sm font-medium text-white">
                  Trading Saham · General Event · Rating Racing
                </p>
              </div>
            </div>

            <div className="mt-5">
              <TeamBannerArtwork allowPhoto={hasTeamBanner} variant="editorial" />
            </div>

            <ul className="mt-5 space-y-2 border-t border-white/15 pt-4 text-xs leading-5 text-[#F7F5F0]/80">
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#7FE0C6]"
                  aria-hidden="true"
                />
                <span>
                  Setiap poin resmi tercatat ke klasemen setelah lolos verifikasi Reviewer.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#F5D89B]"
                  aria-hidden="true"
                />
                <span>
                  Hak akses Peserta, Reviewer, Admin, dan Manajemen dilindungi sesuai wilayah akun.
                </span>
              </li>
            </ul>
          </section>

          <section aria-label="Formulir masuk" className="order-1 flex justify-center md:order-2">
            <LoginForm nextPath={safeNext} />
          </section>
        </div>
      </main>

      <footer className="relative z-10 border-t border-border/80 bg-card/75 px-4 py-3 text-center text-xs text-muted-foreground backdrop-blur-xs sm:px-8">
        AREA 3 — Performance &amp; Rewards Hub · Lingkungan demonstrasi data sintetis (Waktu WIB).
      </footer>
    </div>
  );
}
