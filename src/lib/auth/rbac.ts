export const ROLE_CODES = ['EMPLOYEE', 'REVIEWER', 'ADMIN', 'MANAGEMENT'] as const;
export type RoleCode = (typeof ROLE_CODES)[number];

export const CC_SCOPE_CODES = [
  'JABAR_JUARA',
  'JATENG_DIY',
  'KALIMANTAN',
  'BUDDY',
  'AREA_3',
] as const;
export type CcScopeCode = (typeof CC_SCOPE_CODES)[number];

export const CC_ACCESS_LEVELS = ['none', 'viewer', 'pic', 'manager'] as const;
export type CcAccessLevel = (typeof CC_ACCESS_LEVELS)[number];

export interface CommandCenterPermission {
  accessLevel: Exclude<CcAccessLevel, 'none'>;
  regionId: string | null;
  regionCode: string | null;
  allowAreaScope: boolean;
  allowBuddyScope: boolean;
}

export const ROLE_PRIORITY: readonly RoleCode[] = ['ADMIN', 'MANAGEMENT', 'REVIEWER', 'EMPLOYEE'];

export const ROLE_HOME_ROUTES: Record<RoleCode, string> = {
  ADMIN: '/admin',
  MANAGEMENT: '/management',
  REVIEWER: '/reviewer',
  EMPLOYEE: '/employee',
};

export const ROLE_LABELS: Record<RoleCode, string> = {
  ADMIN: 'Administrator',
  MANAGEMENT: 'Management',
  REVIEWER: 'Reviewer / Supervisor',
  EMPLOYEE: 'Employee',
};

export interface ScopedRoleAssignment {
  roleCode: RoleCode;
  regionId: string | null;
  teamId: string | null;
}

export interface AuthorizedUser {
  id: string;
  email: string;
  fullName: string;
  employeeCode: string;
  regionId: string | null;
  regionName: string | null;
  teamId: string | null;
  teamName: string | null;
  preferredLocale: 'id-ID' | 'en-US';
  status: 'invited' | 'active' | 'suspended' | 'deactivated';
  roles: ScopedRoleAssignment[];
  ccPermissions?: CommandCenterPermission[];
}

export const PROTECTED_ROUTE_ROLES: ReadonlyArray<{
  prefix: string;
  allowed: readonly RoleCode[];
}> = [
  { prefix: '/admin', allowed: ['ADMIN'] },
  { prefix: '/management', allowed: ['MANAGEMENT'] },
  { prefix: '/reviewer', allowed: ['REVIEWER', 'ADMIN'] },
  { prefix: '/employee', allowed: ['EMPLOYEE'] },
  { prefix: '/command-center', allowed: ['ADMIN', 'MANAGEMENT', 'REVIEWER'] },
  { prefix: '/home', allowed: ['ADMIN', 'MANAGEMENT', 'REVIEWER', 'EMPLOYEE'] },
  { prefix: '/guidebook', allowed: ['ADMIN', 'MANAGEMENT', 'REVIEWER', 'EMPLOYEE'] },
];

export function isProtectedPath(pathname: string): boolean {
  return (
    pathname === '/dashboard' ||
    pathname === '/profile' ||
    PROTECTED_ROUTE_ROLES.some(
      (entry) => pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`),
    )
  );
}

export function getUniqueRoleCodes(user: Pick<AuthorizedUser, 'roles'>): RoleCode[] {
  const seen = new Set<RoleCode>();
  for (const item of user.roles) {
    seen.add(item.roleCode);
  }
  return ROLE_PRIORITY.filter((code) => seen.has(code));
}

export function resolveDefaultRouteForRoles(roleCodes: readonly RoleCode[]): string {
  for (const candidate of ROLE_PRIORITY) {
    if (roleCodes.includes(candidate)) {
      return ROLE_HOME_ROUTES[candidate];
    }
  }
  return '/unauthorized';
}

export function canAccessRoute(roleCodes: readonly RoleCode[], pathname: string): boolean {
  if (roleCodes.length === 0) return false;

  const matched = PROTECTED_ROUTE_ROLES.find(
    (entry) => pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`),
  );

  if (!matched) {
    return pathname === '/dashboard' || pathname === '/profile';
  }

  return matched.allowed.some((role) => roleCodes.includes(role));
}

export function isManagementOnlyUser(user: Pick<AuthorizedUser, 'roles'>): boolean {
  const roleCodes = getUniqueRoleCodes(user);
  return roleCodes.length === 1 && roleCodes[0] === 'MANAGEMENT';
}

export function resolveCommandCenterAccessLevel(
  user: Pick<AuthorizedUser, 'status' | 'roles' | 'ccPermissions'>,
): CcAccessLevel {
  if (user.status !== 'active') return 'none';
  const roleCodes = getUniqueRoleCodes(user);

  if (roleCodes.includes('ADMIN')) return 'manager';
  // Management-only accounts must remain strictly read-only even if stale grant rows exist.
  if (isManagementOnlyUser(user)) return 'viewer';

  const perms = user.ccPermissions ?? [];
  if (perms.some((p) => p.accessLevel === 'pic')) return 'pic';
  if (
    perms.some((p) => p.accessLevel === 'viewer') ||
    roleCodes.includes('REVIEWER') ||
    roleCodes.includes('MANAGEMENT')
  ) {
    return 'viewer';
  }
  return 'none';
}

export function resolveModuleAccess(
  user: Pick<AuthorizedUser, 'status' | 'roles' | 'ccPermissions'>,
) {
  const isActive = user.status === 'active';
  const hasGamification = isActive && user.roles.length > 0;
  const commandCenterLevel = resolveCommandCenterAccessLevel(user);
  const hasCommandCenter = commandCenterLevel !== 'none';
  return {
    hasCommandCenter,
    hasGamification,
    isMultiModule: hasCommandCenter && hasGamification,
    commandCenterLevel,
    isManagementOnly: isActive && isManagementOnlyUser(user),
  };
}

export function resolveV3LandingRoute(
  user: Pick<AuthorizedUser, 'status' | 'roles' | 'ccPermissions'>,
): string {
  const access = resolveModuleAccess(user);
  const roleCodes = getUniqueRoleCodes(user);
  if (!access.hasCommandCenter && !access.hasGamification) {
    return '/unauthorized';
  }
  if (
    access.isMultiModule ||
    roleCodes.some((r) => r === 'ADMIN' || r === 'REVIEWER' || r === 'MANAGEMENT')
  ) {
    return '/home';
  }
  if (access.hasCommandCenter) {
    return '/command-center';
  }
  return resolveDefaultRouteForRoles(roleCodes);
}

export function canViewCommandCenter(
  user: Pick<AuthorizedUser, 'status' | 'roles' | 'ccPermissions'>,
): boolean {
  return resolveCommandCenterAccessLevel(user) !== 'none';
}

export function canManageCommandCenter(user: Pick<AuthorizedUser, 'status' | 'roles'>): boolean {
  return user.status === 'active' && getUniqueRoleCodes(user).includes('ADMIN');
}

export function canEditCommandCenterScope(
  user: Pick<AuthorizedUser, 'id' | 'status' | 'roles' | 'ccPermissions'>,
  target: {
    scopeCode: CcScopeCode;
    regionId: string | null;
    assignedPicUserId?: string | null;
  },
): boolean {
  const level = resolveCommandCenterAccessLevel(user);
  if (level === 'manager') return true;
  if (level !== 'pic' || isManagementOnlyUser(user)) return false;

  const perms = user.ccPermissions ?? [];
  return perms.some((perm) => {
    if (perm.accessLevel !== 'pic') return false;
    if (
      target.scopeCode === 'JABAR_JUARA' ||
      target.scopeCode === 'JATENG_DIY' ||
      target.scopeCode === 'KALIMANTAN'
    ) {
      if (!target.regionId) return false;
      return (
        perm.regionId === null ||
        perm.regionId === target.regionId ||
        target.assignedPicUserId === user.id
      );
    }
    if (target.scopeCode === 'AREA_3') return perm.allowAreaScope;
    if (target.scopeCode === 'BUDDY') return perm.allowBuddyScope;
    return false;
  });
}

export function canEditCommandCenterKpiRegion(
  user: Pick<AuthorizedUser, 'status' | 'roles' | 'ccPermissions'>,
  regionId: string,
): boolean {
  const level = resolveCommandCenterAccessLevel(user);
  if (level === 'manager') return true;
  if (level !== 'pic' || isManagementOnlyUser(user)) return false;
  return (user.ccPermissions ?? []).some(
    (perm) => perm.accessLevel === 'pic' && (perm.regionId === null || perm.regionId === regionId),
  );
}

export function canAccessUserRoute(
  user: Pick<AuthorizedUser, 'status' | 'roles' | 'ccPermissions'>,
  pathname: string,
): boolean {
  if (user.status !== 'active') return false;
  const roleCodes = getUniqueRoleCodes(user);
  const access = resolveModuleAccess(user);
  if (!access.hasCommandCenter && !access.hasGamification) return false;

  if (pathname === '/command-center' || pathname.startsWith('/command-center/')) {
    return access.hasCommandCenter;
  }
  if (pathname === '/home') {
    return (
      access.isMultiModule ||
      roleCodes.some((r) => r === 'ADMIN' || r === 'REVIEWER' || r === 'MANAGEMENT')
    );
  }
  if (pathname === '/guidebook' || pathname === '/dashboard' || pathname === '/profile') {
    return true;
  }
  return canAccessRoute(roleCodes, pathname);
}

/** Prevents open-redirect vulnerabilities by accepting only relative internal paths. */
export function sanitizeInternalNextPath(nextPath: string | null | undefined): string | null {
  if (!nextPath) return null;
  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    /[\x00-\x1f\x7f]/.test(trimmed)
  ) {
    return null;
  }
  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.origin !== 'http://localhost') return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

/** Enforces reviewer conflict-of-interest + regional/team scope boundaries. */
export function canReviewSubmission(
  reviewer: AuthorizedUser,
  submission: { userId: string; regionId: string; teamId: string | null },
): boolean {
  if (reviewer.status !== 'active') return false;
  if (reviewer.id === submission.userId) return false;

  return reviewer.roles.some((assignment) => {
    if (assignment.roleCode === 'ADMIN') return true;
    if (assignment.roleCode !== 'REVIEWER') return false;

    const effectiveRegionId = assignment.regionId ?? reviewer.regionId;
    if (!effectiveRegionId || effectiveRegionId !== submission.regionId) {
      return false;
    }

    if (assignment.teamId !== null) {
      return submission.teamId !== null && assignment.teamId === submission.teamId;
    }
    return true;
  });
}
