'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled application boundary error:', error.digest ?? error.message);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card variant="elevated" className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2.5 text-destructive">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-destructive/25 bg-destructive-surface">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <CardTitle>Terjadi Kesalahan Sistem</CardTitle>
          </div>
          <CardDescription className="pt-1.5">
            Halaman mengalami kendala tak terduga. Data Anda tetap aman di server.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error.digest ? (
            <p className="rounded-lg border border-border bg-elevated px-3 py-2 font-mono text-xs text-muted-foreground">
              Referensi: {error.digest}
            </p>
          ) : null}
          <Button type="button" size="lg" onClick={reset} className="w-full">
            <RotateCcw className="h-4 w-4" />
            <span>Muat Ulang Halaman</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
