import {
  Archive,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Gift,
  Lock,
  PauseCircle,
  RotateCcw,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

import { Badge, type BadgeProps } from '@/components/ui/badge';

const statusConfig: Record<
  string,
  { label: string; icon: typeof Clock3; variant: BadgeProps['variant'] }
> = {
  draft: { label: 'Draft', icon: Clock3, variant: 'default' },
  submitted: { label: 'Menunggu Review', icon: Send, variant: 'navy' },
  under_review: { label: 'Dalam Review', icon: Clock3, variant: 'navy' },
  claimed_for_review: { label: 'Sedang Ditinjau', icon: Clock3, variant: 'navy' },
  approved: { label: 'Disetujui', icon: CheckCircle2, variant: 'success' },
  rejected: { label: 'Ditolak', icon: XCircle, variant: 'destructive' },
  revision_requested: { label: 'Perlu Revisi', icon: RotateCcw, variant: 'gold' },
  withdrawn: { label: 'Dibatalkan', icon: CircleAlert, variant: 'outline' },
  active: { label: 'Aktif', icon: CheckCircle2, variant: 'success' },
  paused: { label: 'Dijeda', icon: PauseCircle, variant: 'gold' },
  closed: { label: 'Ditutup', icon: Lock, variant: 'default' },
  finalized: { label: 'Difinalisasi', icon: ShieldCheck, variant: 'gold' },
  archived: { label: 'Diarsipkan', icon: Archive, variant: 'outline' },
  awarded: { label: 'Ditetapkan', icon: Gift, variant: 'gold' },
  pending_fulfillment: { label: 'Menunggu Distribusi', icon: Clock3, variant: 'navy' },
  fulfilled: { label: 'Terkirim / Selesai', icon: CheckCircle2, variant: 'success' },
  revoked: { label: 'Dicabut', icon: XCircle, variant: 'destructive' },
  eligible: { label: 'Eligible', icon: CheckCircle2, variant: 'success' },
  ineligible: { label: 'Tidak Eligible', icon: XCircle, variant: 'destructive' },
  invited: { label: 'Diundang', icon: Send, variant: 'navy' },
  suspended: { label: 'Ditangguhkan', icon: PauseCircle, variant: 'destructive' },
  deactivated: { label: 'Nonaktif', icon: XCircle, variant: 'destructive' },
};

export function StatusBadge({ status }: { status: string }) {
  const config = statusConfig[status] ?? {
    label: status,
    icon: Clock3,
    variant: 'default' as const,
  };
  const Icon = config.icon;
  return (
    <Badge variant={config.variant} className="shrink-0 gap-1.5">
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" strokeWidth={1.75} />
      <span>{config.label}</span>
    </Badge>
  );
}
