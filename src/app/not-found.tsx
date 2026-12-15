import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <p className="font-mono text-xs text-brand-gold font-semibold">404 — NOT FOUND</p>
          <CardTitle>Halaman Tidak Ditemukan</CardTitle>
          <CardDescription>
            Rute yang Anda tuju tidak tersedia atau telah dipindahkan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/">
            <Button className="w-full">Kembali ke Beranda</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
