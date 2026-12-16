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

  return (
    <section
      aria-label="Panduan singkat penggunaan pertama"
      className={cn(
        'arena-enter relative overflow-hidden rounded-xl border border-brand-gold/45 bg-card p-4 shadow-[var(--surface-shadow)] sm:p-5',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-brand-gold"
      />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-brand-gold/45 bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Panduan Singkat AREA 3
            </span>
            <span className="text-xs text-muted-foreground">Dapat dilewati kapan saja</span>
          </div>
          <h2 className="text-base font-semibold text-foreground">
            Dua Modul Terintegrasi dalam Satu Portal
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/guidebook" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Buka Pusat Bantuan</span>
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
            <span>Lewati Panduan</span>
          </Button>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {hasCommandCenter ? (
          <div className="flex flex-col justify-between rounded-lg border border-border bg-elevated/60 p-3 text-xs">
            <div className="space-y-1">
              <p className="flex items-center gap-1.5 font-semibold text-foreground">
                <Compass
                  className="h-3.5 w-3.5 text-primary dark:text-brand-gold"
                  aria-hidden="true"
                />
                <span>1. Command Center</span>
              </p>
              <p className="leading-5 text-muted-foreground">
                Pantau matriks kegiatan 3 wilayah, 4 KPI Area 3, Priority Alerts, dan kalender WIB.{' '}
                {isManagementOnly
                  ? 'Akun Anda berakses pantau baca-saja.'
                  : 'Perbarui status atau KPI sesuai izin wilayah Anda.'}
              </p>
            </div>
            <Link
              href="/command-center"
              className="mt-2 inline-flex items-center gap-1 font-semibold text-primary hover:underline dark:text-brand-gold"
            >
              <span>Buka Command Center</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        ) : null}

        {hasGamification ? (
          <div className="flex flex-col justify-between rounded-lg border border-border bg-elevated/60 p-3 text-xs">
            <div className="space-y-1">
              <p className="flex items-center gap-1.5 font-semibold text-foreground">
                <Gift className="h-3.5 w-3.5 text-brand-gold" aria-hidden="true" />
                <span>{hasCommandCenter ? '2. Gamification' : '1. Gamification Poin'}</span>
              </p>
              <p className="leading-5 text-muted-foreground">
                {hasEmployeeRole
                  ? 'Ajukan pencapaian kompetisi aktif, lacak proses peninjauan, dan lihat posisi klasemen Anda.'
                  : canReview
                    ? 'Periksa antrean klaim peserta secara berfokus lalu putuskan setuju, revisi, atau tolak.'
                    : 'Pantau partisipasi kompetisi wilayah, keandalan review, dan laporan CSV eksekutif.'}
              </p>
            </div>
            <Link
              href={
                hasEmployeeRole
                  ? '/employee/submissions/new'
                  : canReview
                    ? '/reviewer/queue'
                    : canManageAdmin
                      ? '/admin/campaigns'
                      : '/management'
              }
              className="mt-2 inline-flex items-center gap-1 font-semibold text-primary hover:underline dark:text-brand-gold"
            >
              <span>
                {hasEmployeeRole
                  ? 'Ajukan Pencapaian'
                  : canReview
                    ? 'Buka Antrean Review'
                    : canManageAdmin
                      ? 'Kelola Kompetisi'
                      : 'Lihat Ringkasan Eksekutif'}
              </span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>
        ) : null}

        <div className="rounded-lg border border-border bg-elevated/60 p-3 text-xs">
          <p className="flex items-center gap-1.5 font-semibold text-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-brand-success" aria-hidden="true" />
            <span>Asal Poin &amp; Reward</span>
          </p>
          <p className="mt-1 leading-5 text-muted-foreground">
            Poin resmi hanya bertambah setelah pengajuan karyawan disetujui Peninjau dan tercatat di{' '}
            <strong className="text-foreground">Point Ledger</strong>. Status Command Center tidak
            otomatis menambah poin.
          </p>
        </div>

        <div className="rounded-lg border border-border bg-elevated/60 p-3 text-xs">
          <p className="font-semibold text-foreground">Panduan &amp; Pengaturan</p>
          <p className="mt-1 leading-5 text-muted-foreground">
            Gunakan menu samping atau bilah bawah di ponsel untuk berpindah antar tugas tanpa perlu
            mengganti mode akun.
          </p>
          <Link
            href="/guidebook"
            className="mt-2 inline-flex items-center gap-1 font-semibold text-primary hover:underline dark:text-brand-gold"
          >
            <span>Lihat Contoh Tampilan</span>
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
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
