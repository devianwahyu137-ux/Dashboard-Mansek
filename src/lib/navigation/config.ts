import {
  type AuthorizedUser,
  canViewCommandCenter,
  getUniqueRoleCodes,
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
  | 'helpCircle'
  | 'menu';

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
  action?: 'drawer';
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
    label: 'Program & Reward',
    shortLabel: 'Program',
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
    label: 'Pengajuan Saya',
    shortLabel: 'Pengajuan',
    icon: 'activity',
    matchPrefixes: ['/employee/submissions'],
    excludePrefixes: ['/employee/submissions/new'],
  },
];

export function resolveControlCenterHome(roles: readonly RoleCode[]): string | null {
  if (roles.includes('ADMIN') || roles.includes('MANAGEMENT') || roles.includes('REVIEWER')) {
    return '/home';
  }
  return null;
}

export function getAuthorizedHubLinks(roles: readonly RoleCode[]): HubLink[] {
  const hubs: HubLink[] = [];
  if (roles.includes('EMPLOYEE')) {
    hubs.push({
      id: 'participant',
      label: 'Portal Karyawan',
      subtitle: 'Program & Pencapaian',
      href: ROLE_HOME_ROUTES.EMPLOYEE,
    });
  }
  const controlHome = resolveControlCenterHome(roles);
  if (controlHome) {
    hubs.push({
      id: 'control',
      label: 'Portal Pengelola',
      subtitle: roles.includes('ADMIN')
        ? 'Operasional & Pengaturan'
        : roles.includes('MANAGEMENT')
          ? 'Pemantauan & Laporan'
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
    label: 'Command Center',
  };
}

const PENGELOLA_HOME_NAV_ITEM: NavItemConfig = {
  id: 'pengelola-home',
  href: '/home',
  label: 'Beranda',
  shortLabel: 'Beranda',
  icon: 'home',
  matchPrefixes: ['/home', '/admin', '/reviewer', '/management'],
  excludePrefixes: [
    '/admin/campaigns',
    '/admin/rewards',
    '/admin/participants',
    '/admin/audit',
    '/admin/reports',
    '/reviewer/queue',
    '/management/reports',
  ],
};

export function getControlCenterNavItems(roles: readonly RoleCode[]): NavItemConfig[] {
  const isAdmin = roles.includes('ADMIN');
  const isReviewer = roles.includes('REVIEWER');
  const isManagement = roles.includes('MANAGEMENT');

  if (!isAdmin && !isReviewer && !isManagement) {
    return [];
  }

  const items: NavItemConfig[] = [PENGELOLA_HOME_NAV_ITEM];

  if (isReviewer || isAdmin) {
    items.push({
      id: 'cc-review',
      href: '/reviewer/queue',
      label: 'Pengajuan',
      shortLabel: 'Pengajuan',
      icon: 'checkSquare',
      matchPrefixes: ['/reviewer/queue'],
    });
  }

  if (isAdmin) {
    items.push({
      id: 'cc-campaigns',
      href: '/admin/campaigns',
      label: 'Program & Reward',
      shortLabel: 'Program',
      icon: 'clipboard',
      matchPrefixes: ['/admin/campaigns', '/admin/rewards'],
    });
    items.push({
      id: 'cc-participants-rewards',
      href: '/admin/participants',
      label: 'Tim & Akses',
      shortLabel: 'Tim',
      icon: 'users',
      matchPrefixes: ['/admin/participants', '/admin/audit'],
    });
    items.push({
      id: 'cc-reports',
      href: '/admin/reports',
      label: 'Laporan',
      shortLabel: 'Laporan',
      icon: 'fileText',
      matchPrefixes: ['/admin/reports'],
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

/** Unified permission-driven two-portal navigation (Employee & Pengelola). */
export function getUnifiedTaskNavGroups(
  user: Pick<AuthorizedUser, 'status' | 'roles' | 'ccPermissions'>,
): NavTaskGroup[] {
  if (user.status !== 'active') return [];
  const roles = getUniqueRoleCodes(user);
  const access = resolveModuleAccess(user);
  const groups: NavTaskGroup[] = [];

  const operationalItem = getOperationalCommandNavItem(user);
  const isPureEmployee =
    roles.length === 1 && roles[0] === 'EMPLOYEE' && !operationalItem && !access.isMultiModule;

  if (isPureEmployee) {
    groups.push({
      id: 'gamification',
      label: 'Menu Karyawan',
      items: [...PARTICIPANT_NAV_ITEMS],
    });
    return groups;
  }

  const controlItems = getControlCenterNavItems(roles);
  const pengelolaItems: NavItemConfig[] = [];
  const homeItem = controlItems.find((i) => i.id === 'pengelola-home') ?? PENGELOLA_HOME_NAV_ITEM;
  if (access.isMultiModule || controlItems.length > 0) {
    pengelolaItems.push(homeItem);
  }
  if (operationalItem) {
    pengelolaItems.push(operationalItem);
  }
  for (const item of controlItems) {
    if (item.id !== 'pengelola-home') {
      pengelolaItems.push(item);
    }
  }

  if (pengelolaItems.length > 0) {
    groups.push({
      id: 'pengelola',
      label: 'Portal Pengelola',
      items: pengelolaItems,
    });
  }

  if (roles.includes('EMPLOYEE')) {
    groups.push({
      id: 'gamification',
      label: 'Aktivitas Pribadi',
      items: [
        {
          ...PARTICIPANT_NAV_ITEMS[0]!,
          id: 'emp-home',
          label: 'Beranda Pribadi',
        },
        ...PARTICIPANT_NAV_ITEMS.slice(1),
      ],
    });
  }

  return groups;
}

/** Single compact 4-tab mobile bottom bar (Employee vs Pengelola, zero stacked bars). */
export function getUnifiedMobileTabs(
  user: Pick<AuthorizedUser, 'status' | 'roles' | 'ccPermissions'>,
): NavItemConfig[] {
  if (user.status !== 'active') return [];
  const roles = getUniqueRoleCodes(user);
  const access = resolveModuleAccess(user);
  const operationalItem = getOperationalCommandNavItem(user);

  const isPureEmployee =
    roles.length === 1 && roles[0] === 'EMPLOYEE' && !operationalItem && !access.isMultiModule;
  if (isPureEmployee) {
    return [
      { ...PARTICIPANT_NAV_ITEMS[0]!, label: 'Beranda', shortLabel: 'Beranda' },
      { ...PARTICIPANT_NAV_ITEMS[1]!, label: 'Program', shortLabel: 'Program' },
      { ...PARTICIPANT_NAV_ITEMS[2]!, label: 'Klasemen', shortLabel: 'Klasemen' },
      { ...PARTICIPANT_NAV_ITEMS[3]!, label: 'Aktivitas', shortLabel: 'Aktivitas' },
    ];
  }

  const tabs: NavItemConfig[] = [
    {
      ...PENGELOLA_HOME_NAV_ITEM,
      id: 'unified-home',
    },
  ];

  if (operationalItem) {
    tabs.push({
      ...operationalItem,
      label: 'Operasi',
      shortLabel: 'Operasi',
    });
  } else if (roles.includes('MANAGEMENT')) {
    tabs.push({
      id: 'm-mgmt',
      href: '/management',
      label: 'Analisis',
      shortLabel: 'Analisis',
      icon: 'barChart',
      exact: true,
    });
  }

  if (roles.includes('ADMIN') || roles.includes('REVIEWER')) {
    tabs.push({
      id: 'm-review',
      href: '/reviewer/queue',
      label: 'Pengajuan',
      shortLabel: 'Pengajuan',
      icon: 'checkSquare',
      matchPrefixes: ['/reviewer/queue'],
    });
  } else if (roles.includes('MANAGEMENT')) {
    tabs.push({
      id: 'm-reports',
      href: '/management/reports',
      label: 'Laporan',
      shortLabel: 'Laporan',
      icon: 'fileText',
      matchPrefixes: ['/management/reports'],
    });
  } else if (roles.includes('EMPLOYEE')) {
    tabs.push({
      ...PARTICIPANT_PRIMARY_ACTION,
      label: 'Ajukan',
      shortLabel: 'Ajukan',
    });
  }

  tabs.push({
    id: 'mobile-more',
    href: '#drawer',
    label: 'Lainnya',
    shortLabel: 'Lainnya',
    icon: 'menu',
    action: 'drawer',
  });

  return tabs.slice(0, 4);
}

export function resolveShellHeaderTitle(pathname: string): string {
  if (
    pathname === '/home' ||
    pathname === '/admin' ||
    pathname === '/reviewer' ||
    pathname === '/management'
  ) {
    return 'Beranda Pengelola';
  }
  if (pathname === '/command-center' || pathname.startsWith('/command-center/')) {
    return 'Command Center';
  }
  if (pathname === '/guidebook' || pathname.startsWith('/guidebook/')) {
    return 'Pusat Bantuan';
  }
  if (pathname === '/profile' || pathname === '/employee/profile') {
    return 'Profil & Preferensi';
  }
  if (pathname.startsWith('/reviewer/queue')) return 'Pengajuan';
  if (pathname.startsWith('/admin/campaigns') || pathname.startsWith('/admin/rewards')) {
    return 'Program & Reward';
  }
  if (pathname.startsWith('/admin/participants') || pathname.startsWith('/admin/audit')) {
    return 'Tim & Akses';
  }
  if (pathname.startsWith('/admin/reports') || pathname.startsWith('/management/reports')) {
    return 'Laporan';
  }
  if (pathname === '/employee') return 'Beranda Karyawan';
  if (pathname.startsWith('/employee/campaigns') || pathname.startsWith('/employee/rewards')) {
    return 'Program & Reward';
  }
  if (pathname.startsWith('/employee/leaderboard')) return 'Klasemen';
  if (pathname.startsWith('/employee/submissions')) return 'Pengajuan Saya';
  if (pathname.startsWith('/employee')) return 'Portal Karyawan';
  return 'AREA 3 Platform';
}
