import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { signOutAction } from '@/features/auth/actions';
import { getSessionUser } from '@/features/auth/server';
import { getUniqueRoleCodes, resolveDefaultRouteForRoles } from '@/lib/auth/rbac';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function UnauthorizedPage() {
  const user = await getSessionUser();
  const homeRoute = user ? resolveDefaultRouteForRoles(getUniqueRoleCodes(user)) : '/login';

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card variant="elevated" className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2.5 text-destructive">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-destructive/25 bg-destructive-surface">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <CardTitle>Akses Ditolak (403)</CardTitle>
              <p className="text-xs text-muted-foreground">Otorisasi Peran &amp; Wilayah</p>
            </div>
          </div>
          <CardDescription className="pt-2">
            Peran atau cakupan regional akun Anda tidak memiliki izin untuk membuka halaman ini.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          <Link href={homeRoute} className={cn(buttonVariants({ size: 'lg' }), 'w-full')}>
            {user ? 'Kembali ke Beranda Saya' : 'Masuk ke Akun Terdaftar'}
          </Link>
          {user ? (
            <form action={signOutAction}>
              <button
                type="submit"
                className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'w-full')}
              >
                Keluar dari Sesi
              </button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
