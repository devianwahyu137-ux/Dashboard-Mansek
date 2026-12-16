import {
  type AuthorizedUser,
  canViewCommandCenter,
  getUniqueRoleCodes,
  resolveCommandCenterAccessLevel,
  resolveModuleAccess,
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
  | 'fileText'
  | 'helpCircle';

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

export interface NavTaskGroup {
  id: string;
  label: string;
  items: NavItemConfig[];
}

export const HELP_CENTER_NAV_ITEM: NavItemConfig = {
  id: 'help-center',
  href: '/guidebook',
  label: 'Pusat Bantuan',
  shortLabel: 'Bantuan',
  icon: 'helpCircle',
  matchPrefixes: ['/guidebook'],
};

/** Unified permission-driven task navigation (removes forced Participant/Control hub switching). */
export function getUnifiedTaskNavGroups(
  user: Pick<AuthorizedUser, 'status' | 'roles' | 'ccPermissions'>,
): NavTaskGroup[] {
  if (user.status !== 'active') return [];
  const roles = getUniqueRoleCodes(user);
  const access = resolveModuleAccess(user);
  const groups: NavTaskGroup[] = [];

  if (access.isMultiModule) {
    groups.push({
      id: 'home',
      label: 'Utama',
      items: [
        {
          id: 'unified-home',
          href: '/home',
          label: 'Beranda Utama',
          shortLabel: 'Beranda',
          icon: 'home',
          exact: true,
        },
      ],
    });
  }

  const operationalItem = getOperationalCommandNavItem(user);
  if (operationalItem) {
    groups.push({
      id: 'command-center',
      label: 'Operasional Wilayah',
      items: [operationalItem],
    });
  }

  if (roles.includes('EMPLOYEE')) {
    groups.push({
      id: 'gamification',
      label: 'Pencapaian & Poin',
      items: [
        {
          id: 'gamif-home',
          href: '/employee',
          label: access.isMultiModule ? 'Ringkasan Poin' : 'Beranda',
          shortLabel: 'Beranda',
          icon: 'home',
          exact: true,
        },
        ...PARTICIPANT_NAV_ITEMS.slice(1),
      ],
    });
  }

  const controlItems = getControlCenterNavItems(roles);
  if (controlItems.length > 0) {
    groups.push({
      id: 'governance',
      label: 'Verifikasi & Kelola',
      items: controlItems.map((item) => {
        if (item.id === 'cc-home' && roles.includes('ADMIN')) {
          return { ...item, label: 'Ringkasan Admin', shortLabel: 'Admin' };
        }
        if (item.id === 'cc-home' && roles.includes('MANAGEMENT') && !roles.includes('ADMIN')) {
          return { ...item, label: 'Ringkasan Eksekutif', shortLabel: 'Eksekutif' };
        }
        if (item.id === 'cc-home' && roles.includes('REVIEWER')) {
          return { ...item, label: 'Ringkasan Peninjau', shortLabel: 'Peninjau' };
        }
        return item;
      }),
    });
  }

  groups.push({
    id: 'help',
    label: 'Panduan',
    items: [HELP_CENTER_NAV_ITEM],
  });

  return groups;
}

/** Single compact mobile bottom bar (max 5 taps, zero stacked bars). */
export function getUnifiedMobileTabs(
  user: Pick<AuthorizedUser, 'status' | 'roles' | 'ccPermissions'>,
): NavItemConfig[] {
  if (user.status !== 'active') return [];
  const roles = getUniqueRoleCodes(user);
  const access = resolveModuleAccess(user);

  const isPureEmployee = roles.length === 1 && roles[0] === 'EMPLOYEE' && !access.isMultiModule;
  if (isPureEmployee) {
    return [
      PARTICIPANT_NAV_ITEMS[0]!,
      PARTICIPANT_NAV_ITEMS[1]!,
      PARTICIPANT_PRIMARY_ACTION,
      PARTICIPANT_NAV_ITEMS[2]!,
      PARTICIPANT_NAV_ITEMS[3]!,
    ];
  }

  const tabs: NavItemConfig[] = [];

  if (access.isMultiModule) {
    tabs.push({
      id: 'unified-home',
      href: '/home',
      label: 'Beranda',
      shortLabel: 'Beranda',
      icon: 'home',
      exact: true,
    });
  }

  const operationalItem = getOperationalCommandNavItem(user);
  if (operationalItem) {
    tabs.push({ ...operationalItem, shortLabel: 'Command' });
  }

  if (roles.includes('EMPLOYEE') && !roles.includes('ADMIN')) {
    tabs.push(PARTICIPANT_PRIMARY_ACTION);
  }

  if (roles.includes('ADMIN') || roles.includes('REVIEWER')) {
    tabs.push({
      id: 'm-review',
      href: '/reviewer/queue',
      label: 'Antrean Review',
      shortLabel: 'Review',
      icon: 'checkSquare',
      matchPrefixes: ['/reviewer'],
    });
  }

  if (roles.includes('ADMIN')) {
    tabs.push({
      id: 'm-campaigns',
      href: '/admin/campaigns',
      label: 'Kompetisi',
      shortLabel: 'Kompetisi',
      icon: 'clipboard',
      matchPrefixes: ['/admin/campaigns'],
    });
    tabs.push({
      id: 'm-participants',
      href: '/admin/participants',
      label: 'Peserta',
      shortLabel: 'Peserta',
      icon: 'users',
      matchPrefixes: ['/admin/participants', '/admin/rewards'],
    });
  }

  if (roles.includes('MANAGEMENT')) {
    tabs.push({
      id: 'm-mgmt',
      href: '/management',
      label: 'Eksekutif',
      shortLabel: 'Eksekutif',
      icon: 'barChart',
      exact: true,
    });
    tabs.push({
      id: 'm-reports',
      href: '/management/reports',
      label: 'Laporan',
      shortLabel: 'Laporan',
      icon: 'fileText',
      matchPrefixes: ['/management/reports'],
    });
  }

  if (roles.includes('EMPLOYEE')) {
    tabs.push(PARTICIPANT_NAV_ITEMS[2]!);
    tabs.push(PARTICIPANT_NAV_ITEMS[3]!);
  }

  tabs.push(HELP_CENTER_NAV_ITEM);
  return tabs.slice(0, 5);
}

export function resolveShellHeaderTitle(pathname: string): string {
  if (pathname === '/home') return 'Beranda Utama';
  if (pathname === '/command-center' || pathname.startsWith('/command-center/')) {
    return 'Command Center';
  }
  if (pathname === '/guidebook' || pathname.startsWith('/guidebook/')) {
    return 'Pusat Bantuan';
  }
  if (pathname === '/profile' || pathname === '/employee/profile') {
    return 'Profil & Preferensi';
  }
  if (pathname.startsWith('/employee')) return 'Pencapaian & Poin';
  if (pathname.startsWith('/reviewer')) return 'Verifikasi Pencapaian';
  if (pathname.startsWith('/admin')) return 'Administrasi Program';
  if (pathname.startsWith('/management')) return 'Ringkasan Eksekutif';
  return 'AREA 3 Platform';
}
