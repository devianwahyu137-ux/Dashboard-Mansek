import { CheckCircle2, MapPin, ShieldCheck, Trophy } from 'lucide-react';
import { redirect } from 'next/navigation';

import { ThemeToggle } from '@/components/layout/theme-toggle';
import { LoginForm } from '@/features/auth/components/login-form';
import { getSessionUser } from '@/features/auth/server';
import {
  canAccessRoute,
  getUniqueRoleCodes,
  resolveDefaultRouteForRoles,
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
    const roleCodes = getUniqueRoleCodes(user);
    const destination =
      safeNext && canAccessRoute(roleCodes, safeNext)
        ? safeNext
        : resolveDefaultRouteForRoles(roleCodes);
    redirect(destination);
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border/80 bg-card/90 backdrop-blur-xs">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3.5 sm:px-8">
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
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8 lg:py-12">
        <div className="grid w-full max-w-5xl gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
          {/* Corporate Performance Arena Narrative Surface */}
          <section className="relative order-2 overflow-hidden rounded-2xl border border-brand-navy bg-brand-navy p-6 text-white shadow-[var(--surface-shadow-md)] dark:border-border dark:bg-card lg:order-1 sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-brand-gold"
            />
            <div className="space-y-4">
              <span className="inline-flex items-center rounded-full border border-brand-gold/40 bg-brand-gold/15 px-3 py-1 text-xs font-medium text-[#F5D89B]">
                Platform Kinerja Internal · Area 3
              </span>
              <h1 className="text-[26px] leading-[1.2] font-semibold tracking-[-0.02em] text-white sm:text-[32px]">
                Satu Arena Kompetisi. Apresiasi yang Transparan.
              </h1>
              <p className="text-sm leading-6 text-white/80 sm:text-[15px]">
                Ikuti kompetisi aktif, catat pencapaian harian secara terstruktur, dan pantau poin
                resmi serta klasemen tim dalam satu sistem terintegrasi.
              </p>
            </div>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/15 bg-white/6 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#F5D89B]">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cakupan Region</span>
                </div>
                <p className="text-sm font-medium text-white">
                  Jabar Juara · Jateng DIY · Kalimantan
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/6 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7FE0C6]">
                  <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pilar Kompetisi</span>
                </div>
                <p className="text-sm font-medium text-white">
                  Trading Saham · General Event · Rating Racing
                </p>
              </div>
            </div>

            <ul className="mt-7 space-y-3 border-t border-white/15 pt-5 text-xs leading-5 text-white/80">
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#7FE0C6]"
                  aria-hidden="true"
                />
                <span>
                  Setiap poin resmi baru tercatat ke peringkat setelah lolos verifikasi Supervisor /
                  Reviewer.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#F5D89B]"
                  aria-hidden="true"
                />
                <span>
                  Akses peran Peserta, Reviewer, Admin, dan Manajemen dilindungi sesuai wilayah dan
                  kewenangan akun.
                </span>
              </li>
            </ul>
          </section>

          <section className="order-1 flex justify-center lg:order-2">
            <LoginForm nextPath={safeNext} />
          </section>
        </div>
      </main>

      <footer className="border-t border-border/80 bg-card/70 px-4 py-3.5 text-center text-xs text-muted-foreground sm:px-8">
        AREA 3 — Performance &amp; Rewards Hub · Lingkungan demonstrasi data sintetis (Terstandar
        waktu WIB).
      </footer>
    </div>
  );
}
