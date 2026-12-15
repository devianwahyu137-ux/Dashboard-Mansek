'use client';

import { RotateCcw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { StateBanner } from '@/components/ui/state-banner';

export function RouteErrorBanner({ title, reset }: { title: string; reset: () => void }) {
  return (
    <StateBanner
      tone="error"
      title={title}
      description="Terjadi kendala saat mengambil data terbaru dari server. Silakan coba muat ulang."
      action={
        <Button type="button" variant="outline" onClick={reset} className="gap-2">
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Coba Lagi</span>
        </Button>
      }
    />
  );
}
