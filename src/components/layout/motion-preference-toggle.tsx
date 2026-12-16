'use client';

import { Sparkles } from 'lucide-react';
import { useSyncExternalStore } from 'react';

import { cn } from '@/lib/utils';

const STORAGE_KEY = 'area3-reduced-motion';
const MOTION_EVENT = 'area3-motion-change';

function subscribe(callback: () => void): () => void {
  window.addEventListener(MOTION_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(MOTION_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function getSnapshot(): boolean {
  return document.documentElement.dataset.reducedMotion === 'true';
}

function getServerSnapshot(): boolean {
  return false;
}

export function MotionPreferenceToggle() {
  const reduced = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  function setReduced(nextReduced: boolean) {
    if (nextReduced) {
      document.documentElement.dataset.reducedMotion = 'true';
    } else {
      delete document.documentElement.dataset.reducedMotion;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, nextReduced ? 'true' : 'false');
    } catch {
      // Ignore storage access errors in restricted browser modes.
    }
    window.dispatchEvent(new Event(MOTION_EVENT));
  }

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-elevated/60 px-4 py-3">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">Kurangi Gerak Dekoratif</p>
          <p className="text-xs leading-5 text-muted-foreground">
            Menonaktifkan animasi transisi dan ilustrasi berjalan di seluruh aplikasi.
          </p>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={reduced}
        aria-label="Kurangi gerak dekoratif"
        onClick={() => setReduced(!reduced)}
        className={cn(
          'inline-flex min-h-10 shrink-0 items-center rounded-lg border px-3.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          reduced
            ? 'border-primary/40 bg-primary text-primary-foreground'
            : 'border-border bg-card text-foreground hover:bg-muted/70',
        )}
      >
        {reduced ? 'Aktif (Tenang)' : 'Standar'}
      </button>
    </div>
  );
}
