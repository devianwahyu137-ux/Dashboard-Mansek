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
import {
  formatCampaignStatusLabel,
  formatEligibilityStatusLabel,
  formatRewardAwardStatusLabel,
  formatSubmissionStatusLabel,
} from '@/lib/presentation/labels';

const ACCOUNT_STATUS_LABELS: Record<string, string> = {
  active: 'Aktif',
  invited: 'Diundang',
  suspended: 'Ditangguhkan',
  deactivated: 'Nonaktif',
};

function resolveStatusLabel(status: string): string {
  if (status in ACCOUNT_STATUS_LABELS) {
    return ACCOUNT_STATUS_LABELS[status]!;
  }
  const submissionLabel = formatSubmissionStatusLabel(status);
  if (submissionLabel !== status) return submissionLabel;
  if (status === 'claimed_for_review') return 'Sedang Ditinjau';
  const campaignLabel = formatCampaignStatusLabel(status);
  if (campaignLabel !== status) return campaignLabel;
  const awardLabel = formatRewardAwardStatusLabel(status);
  if (awardLabel !== status) return awardLabel;
  const eligibilityLabel = formatEligibilityStatusLabel(status);
  if (eligibilityLabel !== status) return eligibilityLabel;
  return status;
}

const statusVisuals: Record<string, { icon: typeof Clock3; variant: BadgeProps['variant'] }> = {
  draft: { icon: Clock3, variant: 'default' },
  submitted: { icon: Send, variant: 'navy' },
  under_review: { icon: Clock3, variant: 'navy' },
  claimed_for_review: { icon: Clock3, variant: 'navy' },
  approved: { icon: CheckCircle2, variant: 'success' },
  rejected: { icon: XCircle, variant: 'destructive' },
  revision_requested: { icon: RotateCcw, variant: 'gold' },
  withdrawn: { icon: CircleAlert, variant: 'outline' },
  active: { icon: CheckCircle2, variant: 'success' },
  paused: { icon: PauseCircle, variant: 'gold' },
  closed: { icon: Lock, variant: 'default' },
  finalized: { icon: ShieldCheck, variant: 'gold' },
  archived: { icon: Archive, variant: 'outline' },
  awarded: { icon: Gift, variant: 'gold' },
  pending_fulfillment: { icon: Clock3, variant: 'navy' },
  fulfilled: { icon: CheckCircle2, variant: 'success' },
  revoked: { icon: XCircle, variant: 'destructive' },
  eligible: { icon: CheckCircle2, variant: 'success' },
  ineligible: { icon: XCircle, variant: 'destructive' },
  invited: { icon: Send, variant: 'navy' },
  suspended: { icon: PauseCircle, variant: 'destructive' },
  deactivated: { icon: XCircle, variant: 'destructive' },
};

export function StatusBadge({ status }: { status: string }) {
  const visual = statusVisuals[status] ?? {
    icon: Clock3,
    variant: 'default' as const,
  };
  const Icon = visual.icon;
  return (
    <Badge variant={visual.variant} className="shrink-0 gap-1.5">
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" strokeWidth={1.75} />
      <span>{resolveStatusLabel(status)}</span>
    </Badge>
  );
}
