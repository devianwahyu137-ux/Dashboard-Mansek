import { ShieldCheck, Sparkles, Timer } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  type AuthorizedUser,
  ROLE_LABELS,
  type RoleCode,
  getUniqueRoleCodes,
} from '@/lib/auth/rbac';

interface WorkspaceOverviewProps {
  role: RoleCode;
  user: AuthorizedUser;
  headline: string;
  description: string;
  capabilities: readonly string[];
}

export function WorkspaceOverview({
  role,
  user,
  headline,
  description,
  capabilities,
}: WorkspaceOverviewProps) {
  const activeRoles = getUniqueRoleCodes(user);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="gold">{ROLE_LABELS[role]}</Badge>
            <Badge variant="success">Fase 01 — Fondasi Aktif</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{headline}</h1>
          <p className="text-sm text-muted-foreground max-w-2xl">{description}</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Identitas Terautentikasi</CardDescription>
            <CardTitle className="text-lg">{user.fullName}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-muted-foreground">
            <p className="font-mono text-xs">Kode: {user.employeeCode}</p>
            <p>Region: {user.regionName ?? 'Lintas Region / Pusat'}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Kontrol Akses (RBAC + RLS)</CardDescription>
            <CardTitle className="text-lg flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-success" />
              <span>Terverifikasi Server</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {activeRoles.map((item) => (
              <Badge key={item}>{ROLE_LABELS[item]}</Badge>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Zona Waktu Bisnis</CardDescription>
            <CardTitle className="text-lg flex items-center gap-2">
              <Timer className="h-4 w-4 text-brand-gold" />
              <span>Asia/Jakarta (WIB)</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Database menyimpan seluruh timestamp dalam UTC dan mengevaluasi batas waktu dalam WIB.
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-brand-gold" />
            <span>Ruang Lingkup Workspace (Siap Fase 02)</span>
          </CardTitle>
          <CardDescription>
            Shell otentikasi dan proteksi rute telah aktif; alur bisnis lengkap akan dibangun pada
            fase berikutnya.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2 sm:grid-cols-2 text-sm text-muted-foreground">
            {capabilities.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 rounded-md border border-border/70 bg-muted/40 px-3 py-2"
              >
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-brand-gold shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
