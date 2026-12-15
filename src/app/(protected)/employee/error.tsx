'use client';

import { RotateCcw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { StateBanner } from '@/components/ui/state-banner';

export default function EmployeeError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <StateBanner
      tone="error"
      title="Data Participant Hub tidak dapat dimuat"
      description="Terjadi kendala saat mengambil data terbaru dari server. Silakan muat ulang."
      action={
        <Button type="button" variant="outline" onClick={reset} className="gap-2">
          <RotateCcw className="h-4 w-4" />
          <span>Coba Lagi</span>
        </Button>
      }
    />
  );
}
