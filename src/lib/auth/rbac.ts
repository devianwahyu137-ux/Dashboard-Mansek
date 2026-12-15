export const ROLE_CODES = ['EMPLOYEE', 'REVIEWER', 'ADMIN', 'MANAGEMENT'] as const;
export type RoleCode = (typeof ROLE_CODES)[number];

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
}

export const PROTECTED_ROUTE_ROLES: ReadonlyArray<{
  prefix: string;
  allowed: readonly RoleCode[];
}> = [
  { prefix: '/admin', allowed: ['ADMIN'] },
  { prefix: '/management', allowed: ['MANAGEMENT'] },
  { prefix: '/reviewer', allowed: ['REVIEWER', 'ADMIN'] },
  { prefix: '/employee', allowed: ['EMPLOYEE'] },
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
