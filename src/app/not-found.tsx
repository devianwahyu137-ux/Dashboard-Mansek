import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <p className="text-xs font-semibold tracking-wide text-brand-gold">KODE 404</p>
          <CardTitle>Halaman Tidak Ditemukan</CardTitle>
          <CardDescription>
            Halaman yang Anda tuju tidak tersedia atau tautan telah berubah.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/" className={cn(buttonVariants({ size: 'lg' }), 'w-full')}>
            Kembali ke Beranda
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
