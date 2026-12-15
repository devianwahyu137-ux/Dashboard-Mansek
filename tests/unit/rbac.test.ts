import { describe, expect, it } from 'vitest';

import {
  type AuthorizedUser,
  canAccessRoute,
  canReviewSubmission,
  getUniqueRoleCodes,
  isProtectedPath,
  resolveDefaultRouteForRoles,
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
});
