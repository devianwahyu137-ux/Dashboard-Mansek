import {
  type AuthorizedUser,
  canViewCommandCenter,
  resolveCommandCenterAccessLevel,
  ROLE_HOME_ROUTES,
  type RoleCode,
} from '@/lib/auth/rbac';

export type HubId = 'participant' | 'control';

export type NavIconKey =
  | 'home'
  | 'trophy'
  | 'compass'
  | 'activity'
  | 'plus'
  | 'barChart'
  | 'checkSquare'
  | 'clipboard'
  | 'users'
  | 'fileText';

export interface HubLink {
  id: HubId;
  label: string;
  subtitle: string;
  href: string;
}

export interface NavItemConfig {
  id: string;
  href: string;
  label: string;
  shortLabel?: string;
  icon: NavIconKey;
  exact?: boolean;
  matchPrefixes?: readonly string[];
  excludePrefixes?: readonly string[];
}

export const PARTICIPANT_PRIMARY_ACTION: NavItemConfig = {
  id: 'submit-achievement',
  href: '/employee/submissions/new',
  label: 'Ajukan Pencapaian',
  shortLabel: 'Ajukan',
  icon: 'plus',
  exact: true,
};

export const PARTICIPANT_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'home',
    href: '/employee',
    label: 'Beranda',
    shortLabel: 'Beranda',
    icon: 'home',
    exact: true,
  },
  {
    id: 'competitions',
    href: '/employee/campaigns',
    label: 'Kompetisi',
    shortLabel: 'Kompetisi',
    icon: 'compass',
    matchPrefixes: ['/employee/campaigns', '/employee/rewards'],
  },
  {
    id: 'leaderboard',
    href: '/employee/leaderboard',
    label: 'Klasemen',
    shortLabel: 'Klasemen',
    icon: 'trophy',
    matchPrefixes: ['/employee/leaderboard'],
  },
  {
    id: 'my-activities',
    href: '/employee/submissions',
    label: 'Aktivitas Saya',
    shortLabel: 'Aktivitas',
    icon: 'activity',
    matchPrefixes: ['/employee/submissions'],
    excludePrefixes: ['/employee/submissions/new'],
  },
];

export function resolveControlCenterHome(roles: readonly RoleCode[]): string | null {
  if (roles.includes('ADMIN')) return ROLE_HOME_ROUTES.ADMIN;
  if (roles.includes('MANAGEMENT')) return ROLE_HOME_ROUTES.MANAGEMENT;
  if (roles.includes('REVIEWER')) return ROLE_HOME_ROUTES.REVIEWER;
  return null;
}

export function getAuthorizedHubLinks(roles: readonly RoleCode[]): HubLink[] {
  const hubs: HubLink[] = [];
  if (roles.includes('EMPLOYEE')) {
    hubs.push({
      id: 'participant',
      label: 'Participant Hub',
      subtitle: 'Kompetisi & Pencapaian',
      href: ROLE_HOME_ROUTES.EMPLOYEE,
    });
  }
  const controlHome = resolveControlCenterHome(roles);
  if (controlHome) {
    hubs.push({
      id: 'control',
      label: 'Control Center',
      subtitle: roles.includes('ADMIN')
        ? 'Operasional & Governance'
        : roles.includes('MANAGEMENT')
          ? 'Ringkasan Eksekutif'
          : 'Verifikasi Pengajuan',
      href: controlHome,
    });
  }
  return hubs;
}

export function resolveActiveHub(pathname: string, roles: readonly RoleCode[]): HubId {
  if (pathname.startsWith('/employee')) return 'participant';
  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/reviewer') ||
    pathname.startsWith('/management') ||
    pathname.startsWith('/command-center')
  ) {
    return 'control';
  }
  return resolveControlCenterHome(roles) ? 'control' : 'participant';
}

export const COMMAND_CENTER_NAV_ITEM: NavItemConfig = {
  id: 'ops-command-center',
  href: '/command-center',
  label: 'Command Center',
  shortLabel: 'Ops Hub',
  icon: 'compass',
  matchPrefixes: ['/command-center'],
};

export function getOperationalCommandNavItem(
  user: Pick<AuthorizedUser, 'status' | 'roles' | 'ccPermissions'>,
): NavItemConfig | null {
  if (!canViewCommandCenter(user)) {
    return null;
  }
  return {
    ...COMMAND_CENTER_NAV_ITEM,
    label:
      resolveCommandCenterAccessLevel(user) === 'pic' ? 'Command Center (PIC)' : 'Command Center',
  };
}

export function getControlCenterNavItems(roles: readonly RoleCode[]): NavItemConfig[] {
  const isAdmin = roles.includes('ADMIN');
  const isReviewer = roles.includes('REVIEWER');
  const isManagement = roles.includes('MANAGEMENT');

  const items: NavItemConfig[] = [];

  if (isAdmin) {
    items.push({
      id: 'cc-overview',
      href: '/admin',
      label: 'Ringkasan',
      shortLabel: 'Ringkasan',
      icon: 'barChart',
      exact: true,
    });
  } else if (isManagement) {
    items.push({
      id: 'cc-overview',
      href: '/management',
      label: 'Ringkasan',
      shortLabel: 'Ringkasan',
      icon: 'barChart',
      exact: true,
    });
  } else if (isReviewer) {
    items.push({
      id: 'cc-overview',
      href: '/reviewer',
      label: 'Ringkasan',
      shortLabel: 'Ringkasan',
      icon: 'barChart',
      exact: true,
    });
  }

  if (isReviewer || isAdmin) {
    items.push({
      id: 'cc-review',
      href: '/reviewer/queue',
      label: 'Review Pengajuan',
      shortLabel: 'Review',
      icon: 'checkSquare',
      matchPrefixes: ['/reviewer/queue'],
    });
  }

  if (isAdmin) {
    items.push({
      id: 'cc-campaigns',
      href: '/admin/campaigns',
      label: 'Kelola Kompetisi',
      shortLabel: 'Kompetisi',
      icon: 'clipboard',
      matchPrefixes: ['/admin/campaigns'],
    });
    items.push({
      id: 'cc-participants-rewards',
      href: '/admin/participants',
      label: 'Peserta & Reward',
      shortLabel: 'Peserta',
      icon: 'users',
      matchPrefixes: ['/admin/participants', '/admin/rewards'],
    });
    items.push({
      id: 'cc-reports',
      href: '/admin/reports',
      label: 'Laporan',
      shortLabel: 'Laporan',
      icon: 'fileText',
      matchPrefixes: ['/admin/reports', '/admin/audit'],
    });
  } else if (isManagement) {
    items.push({
      id: 'cc-reports',
      href: '/management/reports',
      label: 'Laporan',
      shortLabel: 'Laporan',
      icon: 'fileText',
      matchPrefixes: ['/management/reports'],
    });
  }

  return items;
}

export function isNavItemActive(pathname: string, item: NavItemConfig): boolean {
  if (
    item.excludePrefixes?.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  ) {
    return false;
  }
  if (item.exact) {
    return pathname === item.href;
  }
  const prefixes = item.matchPrefixes ?? [item.href];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
