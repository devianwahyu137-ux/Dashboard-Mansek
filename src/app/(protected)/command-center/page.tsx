import { ContentContainer } from '@/components/ui/content-container';
import { StateBanner } from '@/components/ui/state-banner';
import { requireWorkspaceAccess } from '@/features/auth/server';
import {
  type CommandCenterTabKey,
  CommandCenterWorkspace,
} from '@/features/command-center/components/command-center-workspace';
import { getCommandCenterOverview } from '@/features/command-center/server';
import { isLocalTeamBannerAvailable } from '@/lib/assets/team-banner';

export const dynamic = 'force-dynamic';

const VALID_TABS = new Set<CommandCenterTabKey>([
  'ringkasan',
  'kegiatan',
  'performa',
  'agenda',
  'tools',
]);

export default async function CommandCenterPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; view?: string }>;
}) {
  const user = await requireWorkspaceAccess('/command-center');
  const params = await searchParams;

  const initialTab: CommandCenterTabKey =
    params.tab && VALID_TABS.has(params.tab as CommandCenterTabKey)
      ? (params.tab as CommandCenterTabKey)
      : 'ringkasan';
  const initialMatrixView = params.view === 'arsip' ? 'archived' : 'active';

  const result = await getCommandCenterOverview(user);

  if (!result.data) {
    return (
      <ContentContainer variant="dashboard" className="py-8">
        <StateBanner
          tone="error"
          title="Data Command Center Belum Dapat Dimuat"
          description={result.error ?? 'Terjadi gangguan saat memuat modul Command Center.'}
        />
      </ContentContainer>
    );
  }

  const hasTeamBanner = isLocalTeamBannerAvailable();

  return (
    <CommandCenterWorkspace
      key={`${initialTab}:${initialMatrixView}`}
      overview={result.data}
      currentUserId={user.id}
      initialTab={initialTab}
      initialMatrixView={initialMatrixView}
      hasTeamBanner={hasTeamBanner}
    />
  );
}
