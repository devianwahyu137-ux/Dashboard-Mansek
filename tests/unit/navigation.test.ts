import { describe, expect, it } from 'vitest';

import {
  getAuthorizedHubLinks,
  getControlCenterNavItems,
  getOperationalCommandNavItem,
  getUnifiedMobileTabs,
  getUnifiedTaskNavGroups,
  isNavItemActive,
  PARTICIPANT_NAV_ITEMS,
  PARTICIPANT_PRIMARY_ACTION,
  resolveActiveHub,
  resolveShellHeaderTitle,
} from '@/lib/navigation/config';

describe('Two-Portal navigation configuration', () => {
  it('defines exact 4 primary Employee links + primary action and accurate active matching', () => {
    expect(PARTICIPANT_NAV_ITEMS.map((item) => item.label)).toEqual([
      'Beranda',
      'Program & Reward',
      'Klasemen',
      'Pengajuan Saya',
    ]);
    expect(PARTICIPANT_PRIMARY_ACTION.href).toBe('/employee/submissions/new');

    const mySubmissions = PARTICIPANT_NAV_ITEMS[3]!;
    expect(isNavItemActive('/employee/submissions', mySubmissions)).toBe(true);
    expect(isNavItemActive('/employee/submissions/123', mySubmissions)).toBe(true);
    expect(isNavItemActive('/employee/submissions/123/revision', mySubmissions)).toBe(true);
    expect(isNavItemActive('/employee/submissions/new', mySubmissions)).toBe(false);
    expect(isNavItemActive('/employee/submissions/new', PARTICIPANT_PRIMARY_ACTION)).toBe(true);

    const programs = PARTICIPANT_NAV_ITEMS[1]!;
    expect(isNavItemActive('/employee/campaigns', programs)).toBe(true);
    expect(isNavItemActive('/employee/rewards', programs)).toBe(true);
  });

  it('filters Pengelola portal navigation strictly by authorized roles without merging permissions', () => {
    expect(getControlCenterNavItems(['EMPLOYEE'])).toEqual([]);
    expect(getControlCenterNavItems(['REVIEWER']).map((item) => item.label)).toEqual([
      'Beranda',
      'Pengajuan',
    ]);
    expect(getControlCenterNavItems(['MANAGEMENT']).map((item) => item.label)).toEqual([
      'Beranda',
      'Laporan',
    ]);
    expect(getControlCenterNavItems(['MANAGEMENT']).map((item) => item.href)).toEqual([
      '/home',
      '/management/reports',
    ]);
    expect(getControlCenterNavItems(['ADMIN']).map((item) => item.label)).toEqual([
      'Beranda',
      'Pengajuan',
      'Program & Reward',
      'Tim & Akses',
      'Laporan',
    ]);
  });

  it('supports portal links only when user holds matching roles', () => {
    expect(getAuthorizedHubLinks(['EMPLOYEE']).map((hub) => hub.id)).toEqual(['participant']);
    expect(getAuthorizedHubLinks(['ADMIN']).map((hub) => hub.id)).toEqual(['control']);
    expect(getAuthorizedHubLinks(['REVIEWER', 'EMPLOYEE']).map((hub) => hub.id)).toEqual([
      'participant',
      'control',
    ]);

    expect(resolveActiveHub('/employee/campaigns', ['REVIEWER', 'EMPLOYEE'])).toBe('participant');
    expect(resolveActiveHub('/reviewer/queue', ['REVIEWER', 'EMPLOYEE'])).toBe('control');
    expect(resolveActiveHub('/command-center', ['EMPLOYEE'])).toBe('control');
    expect(resolveActiveHub('/profile', ['EMPLOYEE'])).toBe('participant');
    expect(resolveActiveHub('/profile', ['ADMIN'])).toBe('control');
  });

  it('exposes operational Command Center nav item strictly to authorized users', () => {
    expect(
      getOperationalCommandNavItem({
        status: 'active',
        roles: [{ roleCode: 'EMPLOYEE', regionId: 'r1', teamId: null }],
        ccPermissions: [],
      }),
    ).toBeNull();

    const picItem = getOperationalCommandNavItem({
      status: 'active',
      roles: [{ roleCode: 'EMPLOYEE', regionId: 'r1', teamId: null }],
      ccPermissions: [
        {
          accessLevel: 'pic',
          regionId: 'r1',
          regionCode: 'JABAR_JUARA',
          allowAreaScope: false,
          allowBuddyScope: false,
        },
      ],
    });
    expect(picItem?.href).toBe('/command-center');
    expect(picItem?.label).toBe('Command Center');

    const adminItem = getOperationalCommandNavItem({
      status: 'active',
      roles: [{ roleCode: 'ADMIN', regionId: null, teamId: null }],
      ccPermissions: [],
    });
    expect(adminItem?.href).toBe('/command-center');
    expect(adminItem?.label).toBe('Command Center');
  });

  it('builds simplified two-portal task navigation with secondary help/profile and <=5 mobile tabs', () => {
    const pureEmployeeGroups = getUnifiedTaskNavGroups({
      status: 'active',
      roles: [{ roleCode: 'EMPLOYEE', regionId: 'r1', teamId: null }],
      ccPermissions: [],
    });
    expect(pureEmployeeGroups.map((g) => g.id)).toEqual(['gamification']);
    expect(pureEmployeeGroups[0]!.items.map((i) => i.label)).toEqual([
      'Beranda',
      'Program & Reward',
      'Klasemen',
      'Pengajuan Saya',
    ]);
    expect(
      getUnifiedMobileTabs({
        status: 'active',
        roles: [{ roleCode: 'EMPLOYEE', regionId: 'r1', teamId: null }],
        ccPermissions: [],
      }).map((t) => ({ href: t.href, label: t.shortLabel ?? t.label })),
    ).toEqual([
      { href: '/employee', label: 'Beranda' },
      { href: '/employee/campaigns', label: 'Program' },
      { href: '/employee/leaderboard', label: 'Klasemen' },
      { href: '/employee/submissions', label: 'Aktivitas' },
    ]);

    const adminGroups = getUnifiedTaskNavGroups({
      status: 'active',
      roles: [{ roleCode: 'ADMIN', regionId: null, teamId: null }],
      ccPermissions: [],
    });
    expect(adminGroups.map((g) => g.id)).toEqual(['pengelola']);
    expect(adminGroups[0]!.items.map((i) => i.label)).toEqual([
      'Beranda',
      'Command Center',
      'Pengajuan',
      'Program & Reward',
      'Tim & Akses',
      'Laporan',
    ]);

    const mgmtGroups = getUnifiedTaskNavGroups({
      status: 'active',
      roles: [{ roleCode: 'MANAGEMENT', regionId: null, teamId: null }],
      ccPermissions: [],
    });
    expect(mgmtGroups[0]!.items.map((i) => i.label)).toEqual([
      'Beranda',
      'Command Center',
      'Laporan',
    ]);

    const employeePicGroups = getUnifiedTaskNavGroups({
      status: 'active',
      roles: [{ roleCode: 'EMPLOYEE', regionId: 'r1', teamId: null }],
      ccPermissions: [
        {
          accessLevel: 'pic',
          regionId: 'r1',
          regionCode: 'JABAR_JUARA',
          allowAreaScope: false,
          allowBuddyScope: false,
        },
      ],
    });
    expect(employeePicGroups.map((g) => g.id)).toEqual(['pengelola', 'gamification']);

    const adminTabs = getUnifiedMobileTabs({
      status: 'active',
      roles: [{ roleCode: 'ADMIN', regionId: null, teamId: null }],
      ccPermissions: [],
    });
    expect(adminTabs.map((t) => t.shortLabel ?? t.label)).toEqual([
      'Beranda',
      'Operasi',
      'Pengajuan',
      'Lainnya',
    ]);
    expect(adminTabs.map((t) => t.href)).toEqual([
      '/home',
      '/command-center',
      '/reviewer/queue',
      '#drawer',
    ]);

    const reviewerPicTabs = getUnifiedMobileTabs({
      status: 'active',
      roles: [
        { roleCode: 'EMPLOYEE', regionId: 'r1', teamId: null },
        { roleCode: 'REVIEWER', regionId: 'r1', teamId: null },
      ],
      ccPermissions: [
        {
          accessLevel: 'pic',
          regionId: 'r1',
          regionCode: 'JABAR_JUARA',
          allowAreaScope: false,
          allowBuddyScope: false,
        },
      ],
    });
    expect(reviewerPicTabs.map((t) => t.href)).toEqual([
      '/home',
      '/command-center',
      '/reviewer/queue',
      '#drawer',
    ]);

    expect(resolveShellHeaderTitle('/home')).toBe('Beranda Pengelola');
    expect(resolveShellHeaderTitle('/command-center')).toBe('Command Center');
    expect(resolveShellHeaderTitle('/guidebook')).toBe('Pusat Bantuan');
    expect(resolveShellHeaderTitle('/reviewer/queue')).toBe('Pengajuan');
    expect(resolveShellHeaderTitle('/admin/campaigns')).toBe('Program & Reward');
    expect(resolveShellHeaderTitle('/admin/participants')).toBe('Tim & Akses');
    expect(resolveShellHeaderTitle('/admin/reports')).toBe('Laporan');
  });
});
