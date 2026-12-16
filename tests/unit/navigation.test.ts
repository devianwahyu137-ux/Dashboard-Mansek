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

describe('Two-Hub navigation configuration', () => {
  it('defines exact 4 primary Participant Hub links + primary action and accurate active matching', () => {
    expect(PARTICIPANT_NAV_ITEMS.map((item) => item.label)).toEqual([
      'Beranda',
      'Kompetisi',
      'Klasemen',
      'Aktivitas Saya',
    ]);
    expect(PARTICIPANT_PRIMARY_ACTION.href).toBe('/employee/submissions/new');

    const myActivities = PARTICIPANT_NAV_ITEMS[3]!;
    expect(isNavItemActive('/employee/submissions', myActivities)).toBe(true);
    expect(isNavItemActive('/employee/submissions/123', myActivities)).toBe(true);
    expect(isNavItemActive('/employee/submissions/123/revision', myActivities)).toBe(true);
    expect(isNavItemActive('/employee/submissions/new', myActivities)).toBe(false);
    expect(isNavItemActive('/employee/submissions/new', PARTICIPANT_PRIMARY_ACTION)).toBe(true);
  });

  it('filters Control Center navigation strictly by authorized roles without merging permissions', () => {
    expect(getControlCenterNavItems(['EMPLOYEE'])).toEqual([]);
    expect(getControlCenterNavItems(['REVIEWER']).map((item) => item.label)).toEqual([
      'Ringkasan',
      'Review Pengajuan',
    ]);
    expect(getControlCenterNavItems(['MANAGEMENT']).map((item) => item.label)).toEqual([
      'Ringkasan',
      'Laporan',
    ]);
    expect(getControlCenterNavItems(['MANAGEMENT']).map((item) => item.href)).toEqual([
      '/management',
      '/management/reports',
    ]);
    expect(getControlCenterNavItems(['ADMIN']).map((item) => item.label)).toEqual([
      'Ringkasan',
      'Review Pengajuan',
      'Kelola Kompetisi',
      'Peserta & Reward',
      'Laporan',
    ]);
  });

  it('supports hub switching only when user holds multiple authorized hubs', () => {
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
    expect(picItem?.label).toBe('Command Center (PIC)');

    const adminItem = getOperationalCommandNavItem({
      status: 'active',
      roles: [{ roleCode: 'ADMIN', regionId: null, teamId: null }],
      ccPermissions: [],
    });
    expect(adminItem?.href).toBe('/command-center');
    expect(adminItem?.label).toBe('Command Center');
  });

  it('builds unified permission-driven task navigation and single <=5 mobile tab bars without hub switching', () => {
    const pureEmployeeGroups = getUnifiedTaskNavGroups({
      status: 'active',
      roles: [{ roleCode: 'EMPLOYEE', regionId: 'r1', teamId: null }],
      ccPermissions: [],
    });
    expect(pureEmployeeGroups.map((g) => g.id)).toEqual(['gamification', 'help']);
    expect(
      getUnifiedMobileTabs({
        status: 'active',
        roles: [{ roleCode: 'EMPLOYEE', regionId: 'r1', teamId: null }],
        ccPermissions: [],
      }).map((t) => t.href),
    ).toEqual([
      '/employee',
      '/employee/campaigns',
      '/employee/submissions/new',
      '/employee/leaderboard',
      '/employee/submissions',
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
    expect(employeePicGroups.map((g) => g.id)).toEqual([
      'home',
      'command-center',
      'gamification',
      'help',
    ]);

    const adminTabs = getUnifiedMobileTabs({
      status: 'active',
      roles: [{ roleCode: 'ADMIN', regionId: null, teamId: null }],
      ccPermissions: [],
    });
    expect(adminTabs.length).toBeLessThanOrEqual(5);
    expect(adminTabs.map((t) => t.href)).toContain('/home');
    expect(adminTabs.map((t) => t.href)).toContain('/command-center');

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
      '/employee/submissions/new',
      '/reviewer/queue',
      '/employee/leaderboard',
    ]);

    expect(resolveShellHeaderTitle('/home')).toBe('Beranda Utama');
    expect(resolveShellHeaderTitle('/command-center')).toBe('Command Center');
    expect(resolveShellHeaderTitle('/guidebook')).toBe('Pusat Bantuan');
  });
});
