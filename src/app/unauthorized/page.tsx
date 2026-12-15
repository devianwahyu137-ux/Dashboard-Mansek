import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { signOutAction } from '@/features/auth/actions';
import { getSessionUser } from '@/features/auth/server';
import { getUniqueRoleCodes, resolveDefaultRouteForRoles } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export default async function UnauthorizedPage() {
  const user = await getSessionUser();
  const homeRoute = user ? resolveDefaultRouteForRoles(getUniqueRoleCodes(user)) : '/login';

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="h-5 w-5" />
            <CardTitle>Akses Ditolak (403)</CardTitle>
          </div>
          <CardDescription>
            Peran atau cakupan regional akun Anda tidak memiliki izin untuk membuka halaman ini.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Link href={homeRoute} className="block">
            <Button className="w-full">
              {user ? 'Kembali ke Workspace Saya' : 'Masuk ke Akun Terdaftar'}
            </Button>
          </Link>
          {user ? (
            <form action={signOutAction}>
              <Button type="submit" variant="outline" className="w-full">
                Keluar dari Sesi
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
