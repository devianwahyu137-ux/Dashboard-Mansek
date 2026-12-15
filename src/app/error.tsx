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
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            <CardTitle>Terjadi Kesalahan Sistem</CardTitle>
          </div>
          <CardDescription>
            Halaman mengalami kendala tak terduga. Data Anda tetap aman di server.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error.digest ? (
            <p className="rounded bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">
              Referensi: {error.digest}
            </p>
          ) : null}
          <Button type="button" onClick={reset} className="w-full gap-2">
            <RotateCcw className="h-4 w-4" />
            <span>Muat Ulang Halaman</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
