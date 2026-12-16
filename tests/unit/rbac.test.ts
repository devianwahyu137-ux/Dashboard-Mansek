import { describe, expect, it } from 'vitest';

import {
  type AuthorizedUser,
  canAccessRoute,
  canAccessUserRoute,
  canEditCommandCenterKpiRegion,
  canEditCommandCenterScope,
  canManageCommandCenter,
  canReviewSubmission,
  getUniqueRoleCodes,
  isProtectedPath,
  resolveCommandCenterAccessLevel,
  resolveDefaultRouteForRoles,
  resolveModuleAccess,
  resolveV3LandingRoute,
  sanitizeInternalNextPath,
} from '@/lib/auth/rbac';

const makeUser = (overrides: Partial<AuthorizedUser> = {}): AuthorizedUser => ({
  id: 'user-1',
  email: 'demo@area3-demo.invalid',
  fullName: 'Demo User',
  employeeCode: 'SYN-001',
  regionId: 'region-jabar',
  regionName: 'Jabar Juara',
  teamId: 'team-bandung',
  teamName: 'Tim Bandung',
  preferredLocale: 'id-ID',
  status: 'active',
  roles: [{ roleCode: 'EMPLOYEE', regionId: 'region-jabar', teamId: 'team-bandung' }],
  ...overrides,
});

describe('RBAC & authorization guards', () => {
  it('resolves deterministic default route for single and multi-role users', () => {
    expect(resolveDefaultRouteForRoles(['EMPLOYEE'])).toBe('/employee');
    expect(resolveDefaultRouteForRoles(['REVIEWER', 'EMPLOYEE'])).toBe('/reviewer');
    expect(resolveDefaultRouteForRoles(['MANAGEMENT', 'REVIEWER'])).toBe('/management');
    expect(resolveDefaultRouteForRoles(['EMPLOYEE', 'ADMIN'])).toBe('/admin');
    expect(resolveDefaultRouteForRoles([])).toBe('/unauthorized');
  });

  it('deduplicates and orders user role codes by priority', () => {
    const user = makeUser({
      roles: [
        { roleCode: 'EMPLOYEE', regionId: 'region-jabar', teamId: 'team-bandung' },
        { roleCode: 'REVIEWER', regionId: 'region-jabar', teamId: null },
        { roleCode: 'REVIEWER', regionId: 'region-jateng', teamId: null },
      ],
    });
    expect(getUniqueRoleCodes(user)).toEqual(['REVIEWER', 'EMPLOYEE']);
  });

  it('enforces route permissions strictly', () => {
    expect(canAccessRoute(['EMPLOYEE'], '/employee')).toBe(true);
    expect(canAccessRoute(['EMPLOYEE'], '/reviewer')).toBe(false);
    expect(canAccessRoute(['EMPLOYEE'], '/admin')).toBe(false);
    expect(canAccessRoute(['MANAGEMENT'], '/management')).toBe(true);
    expect(canAccessRoute(['MANAGEMENT'], '/admin')).toBe(false);
    expect(canAccessRoute(['MANAGEMENT'], '/reviewer')).toBe(false);
    expect(canAccessRoute(['REVIEWER', 'EMPLOYEE'], '/reviewer')).toBe(true);
    expect(canAccessRoute(['REVIEWER', 'EMPLOYEE'], '/employee')).toBe(true);
    expect(canAccessRoute(['ADMIN'], '/reviewer')).toBe(true);
    expect(canAccessRoute(['ADMIN'], '/reviewer/queue')).toBe(true);
    expect(canAccessRoute(['MANAGEMENT'], '/profile')).toBe(true);
    expect(canAccessRoute([], '/profile')).toBe(false);
  });

  it('identifies protected routes accurately', () => {
    expect(isProtectedPath('/employee')).toBe(true);
    expect(isProtectedPath('/reviewer/queue')).toBe(true);
    expect(isProtectedPath('/admin')).toBe(true);
    expect(isProtectedPath('/management')).toBe(true);
    expect(isProtectedPath('/dashboard')).toBe(true);
    expect(isProtectedPath('/profile')).toBe(true);
    expect(isProtectedPath('/login')).toBe(false);
    expect(isProtectedPath('/api/health')).toBe(false);
  });

  it('sanitizes internal redirect paths to block open redirects', () => {
    expect(sanitizeInternalNextPath('/employee')).toBe('/employee');
    expect(sanitizeInternalNextPath('/reviewer?tab=pending')).toBe('/reviewer?tab=pending');
    expect(sanitizeInternalNextPath('//evil.example.com')).toBeNull();
    expect(sanitizeInternalNextPath('https://evil.example.com')).toBeNull();
    expect(sanitizeInternalNextPath('/\\evil.example.com')).toBeNull();
    expect(sanitizeInternalNextPath('/employee\nLocation: evil')).toBeNull();
    expect(sanitizeInternalNextPath('')).toBeNull();
  });

  it('prevents self-review and enforces regional & team scope for reviewers', () => {
    const reviewer = makeUser({
      id: 'reviewer-jabar',
      roles: [{ roleCode: 'REVIEWER', regionId: 'region-jabar', teamId: null }],
    });

    // Self-review blocked even in same region
    expect(
      canReviewSubmission(reviewer, {
        userId: 'reviewer-jabar',
        regionId: 'region-jabar',
        teamId: 'team-bandung',
      }),
    ).toBe(false);

    // Same region employee allowed
    expect(
      canReviewSubmission(reviewer, {
        userId: 'emp-jabar',
        regionId: 'region-jabar',
        teamId: 'team-bandung',
      }),
    ).toBe(true);

    // Cross-region employee blocked
    expect(
      canReviewSubmission(reviewer, {
        userId: 'emp-jateng',
        regionId: 'region-jateng',
        teamId: 'team-semarang',
      }),
    ).toBe(false);

    // Team-scoped reviewer cannot review another team in same region
    const teamReviewer = makeUser({
      id: 'reviewer-team',
      roles: [{ roleCode: 'REVIEWER', regionId: 'region-jabar', teamId: 'team-bandung' }],
    });
    expect(
      canReviewSubmission(teamReviewer, {
        userId: 'emp-other-team',
        regionId: 'region-jabar',
        teamId: 'team-bogor',
      }),
    ).toBe(false);

    // Suspended reviewer blocked
    expect(
      canReviewSubmission(makeUser({ ...reviewer, status: 'suspended' }), {
        userId: 'emp-jabar',
        regionId: 'region-jabar',
        teamId: 'team-bandung',
      }),
    ).toBe(false);
  });

  it('resolves V3 integrated permissions, landing routes, PIC regional boundaries, and Management read-only lock', () => {
    const pureEmployee = makeUser();
    expect(resolveModuleAccess(pureEmployee)).toEqual({
      hasCommandCenter: false,
      hasGamification: true,
      isMultiModule: false,
      commandCenterLevel: 'none',
      isManagementOnly: false,
    });
    expect(resolveV3LandingRoute(pureEmployee)).toBe('/employee');
    expect(canAccessUserRoute(pureEmployee, '/command-center')).toBe(false);

    const ccOnlyPic = makeUser({
      roles: [],
      ccPermissions: [
        {
          accessLevel: 'pic',
          regionId: 'region-jabar',
          regionCode: 'JABAR_JUARA',
          allowAreaScope: false,
          allowBuddyScope: false,
        },
      ],
    });
    expect(resolveV3LandingRoute(ccOnlyPic)).toBe('/command-center');
    expect(canAccessUserRoute(ccOnlyPic, '/command-center')).toBe(true);
    expect(canAccessUserRoute(ccOnlyPic, '/employee')).toBe(false);
    expect(
      canEditCommandCenterScope(ccOnlyPic, { scopeCode: 'JABAR_JUARA', regionId: 'region-jabar' }),
    ).toBe(true);
    expect(
      canEditCommandCenterScope(ccOnlyPic, { scopeCode: 'JATENG_DIY', regionId: 'region-jateng' }),
    ).toBe(false);
    expect(canEditCommandCenterScope(ccOnlyPic, { scopeCode: 'AREA_3', regionId: null })).toBe(
      false,
    );
    expect(canEditCommandCenterKpiRegion(ccOnlyPic, 'region-jabar')).toBe(true);
    expect(canEditCommandCenterKpiRegion(ccOnlyPic, 'region-jateng')).toBe(false);
    expect(canManageCommandCenter(ccOnlyPic)).toBe(false);

    const multiRoleReviewerPic = makeUser({
      roles: [
        { roleCode: 'REVIEWER', regionId: 'region-jabar', teamId: null },
        { roleCode: 'EMPLOYEE', regionId: 'region-jabar', teamId: 'team-bandung' },
      ],
      ccPermissions: [
        {
          accessLevel: 'pic',
          regionId: 'region-jabar',
          regionCode: 'JABAR_JUARA',
          allowAreaScope: false,
          allowBuddyScope: false,
        },
      ],
    });
    expect(resolveV3LandingRoute(multiRoleReviewerPic)).toBe('/home');
    expect(canManageCommandCenter(multiRoleReviewerPic)).toBe(false);

    // Management-only stays read-only even if stale ccPermissions appear
    const mgmt = makeUser({
      roles: [{ roleCode: 'MANAGEMENT', regionId: null, teamId: null }],
      ccPermissions: [
        {
          accessLevel: 'pic',
          regionId: null,
          regionCode: null,
          allowAreaScope: true,
          allowBuddyScope: true,
        },
      ],
    });
    expect(resolveCommandCenterAccessLevel(mgmt)).toBe('viewer');
    expect(
      canEditCommandCenterScope(mgmt, { scopeCode: 'JABAR_JUARA', regionId: 'region-jabar' }),
    ).toBe(false);
    expect(canEditCommandCenterKpiRegion(mgmt, 'region-jabar')).toBe(false);
    expect(resolveV3LandingRoute(mgmt)).toBe('/home');

    expect(isProtectedPath('/home')).toBe(true);
    expect(isProtectedPath('/command-center')).toBe(true);
    expect(isProtectedPath('/command-center/kpi')).toBe(true);
  });
});
