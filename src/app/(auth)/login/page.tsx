import { CheckCircle2, MapPin, ShieldCheck, Trophy } from 'lucide-react';
import { redirect } from 'next/navigation';

import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Badge } from '@/components/ui/badge';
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
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3.5 sm:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-navy text-xs font-bold tracking-wider text-brand-gold border border-brand-gold/40">
            A3
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">AREA 3 — Performance &amp; Rewards Hub</p>
            <p className="truncate text-xs text-muted-foreground">
              One Team. One Challenge. One Achievement.
            </p>
          </div>
        </div>
        <ThemeToggle />
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:px-8">
        <div className="w-full max-w-5xl grid gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
          {/* Executive Briefing Column (desktop & tablet context, concise on mobile) */}
          <section className="space-y-6 rounded-lg border border-border bg-card p-6 sm:p-8 order-2 lg:order-1">
            <div className="space-y-3">
              <Badge variant="gold">Platform Internal Area 3</Badge>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Portal Kinerja, Verifikasi, dan Apresiasi Terpadu
              </h1>
              <p className="text-sm leading-6 text-muted-foreground">
                Pantau progres campaign, ajukan laporan pencapaian secara terstruktur, dan validasi
                poin terverifikasi dengan catatan Point Ledger yang transparan serta auditable.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-border bg-muted/35 p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 text-brand-gold" />
                  <span>Cakupan Region</span>
                </div>
                <p className="text-sm font-medium">Jabar Juara · Jateng DIY · Kalimantan</p>
              </div>
              <div className="rounded-md border border-border bg-muted/35 p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Trophy className="h-3.5 w-3.5 text-success" />
                  <span>Kategori Terkonfigurasi</span>
                </div>
                <p className="text-sm font-medium">Trading Saham · General Event · Rating Racing</p>
              </div>
            </div>

            <ul className="space-y-2.5 border-t border-border pt-5 text-xs text-muted-foreground">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <span>
                  Poin resmi hanya dicatat pada Point Ledger append-only setelah verifikasi
                  Reviewer.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                <span>
                  Isolasi data regional dan kontrol peran (Employee, Reviewer, Admin, Management)
                  diterapkan pada server &amp; Row Level Security.
                </span>
              </li>
            </ul>
          </section>

          <section className="flex justify-center order-1 lg:order-2">
            <LoginForm nextPath={safeNext} />
          </section>
        </div>
      </main>

      <footer className="border-t border-border bg-card px-4 py-3 text-center text-xs text-muted-foreground sm:px-8">
        AREA 3 — Performance &amp; Rewards Hub · Lingkungan pengembangan menggunakan data
        demonstrasi sintetis (WIB / Asia/Jakarta).
      </footer>
    </div>
  );
}
