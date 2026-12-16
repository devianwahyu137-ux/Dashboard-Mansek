'use client';

import { ArrowRight, BookOpen, Compass, Gift, RotateCcw, ShieldCheck, X } from 'lucide-react';
import Link from 'next/link';
import { useSyncExternalStore } from 'react';

import { Button, buttonVariants } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

const ONBOARDING_EVENT = 'area3-v3-onboarding-change';

function getStorageKey(userId: string): string {
  return `area3-v3-onboarding-dismissed:${userId}`;
}

function subscribeOnboarding(callback: () => void): () => void {
  window.addEventListener(ONBOARDING_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(ONBOARDING_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

export interface FirstUseGuideProps {
  userId: string;
  hasCommandCenter: boolean;
  hasGamification: boolean;
  hasEmployeeRole: boolean;
  canReview: boolean;
  canManageAdmin: boolean;
  isManagementOnly: boolean;
  className?: string;
}

export function FirstUseGuide({
  userId,
  hasCommandCenter,
  hasGamification,
  hasEmployeeRole,
  canReview,
  canManageAdmin,
  isManagementOnly,
  className,
}: FirstUseGuideProps) {
  const storageKey = getStorageKey(userId);
  const dismissed = useSyncExternalStore(
    subscribeOnboarding,
    () => {
      try {
        return window.localStorage.getItem(storageKey) === 'true';
      } catch {
        return false;
      }
    },
    () => false,
  );

  if (dismissed) return null;

  function handleDismiss() {
    try {
      window.localStorage.setItem(storageKey, 'true');
    } catch {
      // Ignore storage errors in restricted modes.
    }
    window.dispatchEvent(new Event(ONBOARDING_EVENT));
  }

  const isPureEmployee = hasEmployeeRole && !hasCommandCenter && !canReview && !canManageAdmin;

  return (
    <section
      aria-label="Panduan singkat penggunaan pertama"
      className={cn(
        'arena-enter relative overflow-hidden rounded-xl border border-brand-gold/45 bg-card p-3.5 shadow-[var(--surface-shadow)] sm:p-4',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#10273D] via-[#C9A66B] to-[#16856E]"
      />

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-brand-gold/45 bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Panduan Singkat AREA 3
          </span>
          <span className="text-xs font-medium text-muted-foreground">
            {isPureEmployee
              ? 'Pilih aktivitas → kirim bukti → pantau poin & klasemen.'
              : 'Satu akses untuk Command Center operasional dan tata kelola pengajuan.'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Link href="/guidebook" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bantuan</span>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleDismiss}
            aria-label="Lewati panduan singkat"
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lewati</span>
          </Button>
        </div>
      </div>

      <div
        className={cn(
          'mt-3 grid gap-2.5',
          hasCommandCenter && hasGamification ? 'sm:grid-cols-2' : 'sm:grid-cols-2',
        )}
      >
        {isPureEmployee ? (
          <>
            <Link
              href="/employee/submissions/new"
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated/60 px-3 py-2.5 text-xs transition-colors hover:border-primary/40 hover:bg-muted/50"
            >
              <div>
                <p className="font-semibold text-foreground">1. Ajukan Pencapaian</p>
                <p className="text-muted-foreground">
                  Isi form singkat sesuai kategori program aktif.
                </p>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            </Link>
            <Link
              href="/employee/leaderboard"
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated/60 px-3 py-2.5 text-xs transition-colors hover:border-primary/40 hover:bg-muted/50"
            >
              <div>
                <p className="flex items-center gap-1.5 font-semibold text-foreground">
                  <ShieldCheck className="h-3.5 w-3.5 text-brand-success" aria-hidden="true" />
                  <span>2. Verifikasi &amp; Poin Resmi</span>
                </p>
                <p className="text-muted-foreground">
                  Poin masuk klasemen &amp; reward setelah disetujui.
                </p>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            </Link>
          </>
        ) : (
          <>
            {hasCommandCenter ? (
              <Link
                href="/command-center"
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated/60 px-3 py-2.5 text-xs transition-colors hover:border-primary/40 hover:bg-muted/50"
              >
                <div>
                  <p className="flex items-center gap-1.5 font-semibold text-foreground">
                    <Compass
                      className="h-3.5 w-3.5 text-primary dark:text-brand-gold"
                      aria-hidden="true"
                    />
                    <span>Command Center</span>
                  </p>
                  <p className="text-muted-foreground">
                    {isManagementOnly
                      ? 'Pantau progres wilayah, 4 KPI, dan kalender WIB (baca-saja).'
                      : 'Perbarui status cakupan Matrix atau KPI wilayah sesuai hak Anda.'}
                  </p>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              </Link>
            ) : null}

            <Link
              href={
                canReview
                  ? '/reviewer/queue'
                  : canManageAdmin
                    ? '/admin/campaigns'
                    : '/management/reports'
              }
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-elevated/60 px-3 py-2.5 text-xs transition-colors hover:border-primary/40 hover:bg-muted/50"
            >
              <div>
                <p className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Gift className="h-3.5 w-3.5 text-brand-gold" aria-hidden="true" />
                  <span>
                    {canReview
                      ? 'Verifikasi Pengajuan'
                      : canManageAdmin
                        ? 'Program & Reward'
                        : 'Laporan Kinerja'}
                  </span>
                </p>
                <p className="text-muted-foreground">
                  Poin karyawan hanya dicatat setelah disetujui peninjau (terpisah dari Command
                  Center).
                </p>
              </div>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            </Link>
          </>
        )}
      </div>
    </section>
  );
}

export function ResetOnboardingGuideButton({ userId }: { userId: string }) {
  const { pushToast } = useToast();

  function handleReset() {
    try {
      window.localStorage.removeItem(getStorageKey(userId));
    } catch {
      // Ignore storage errors.
    }
    window.dispatchEvent(new Event(ONBOARDING_EVENT));
    pushToast({
      title: 'Panduan singkat diaktifkan kembali',
      description: 'Panduan pengenalan akan muncul lagi di halaman Beranda.',
      tone: 'success',
    });
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={handleReset}>
      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Tampilkan Ulang Panduan Awal</span>
    </Button>
  );
}
