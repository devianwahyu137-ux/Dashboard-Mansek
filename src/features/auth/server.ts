import { redirect } from 'next/navigation';
import { cache } from 'react';

import {
  type AuthorizedUser,
  type CommandCenterPermission,
  type RoleCode,
  ROLE_CODES,
  type ScopedRoleAssignment,
  canAccessUserRoute,
} from '@/lib/auth/rbac';
import { createSupabaseServerClient } from '@/lib/supabase/server';

interface RawProfileRow {
  id: string;
  employee_code: string;
  full_name: string;
  email: string;
  region_id: string | null;
  team_id: string | null;
  preferred_locale: 'id-ID' | 'en-US' | null;
  status: AuthorizedUser['status'];
  regions: { name: string } | Array<{ name: string }> | null;
  teams: { name: string } | Array<{ name: string }> | null;
}

interface RawUserRoleRow {
  region_id: string | null;
  team_id: string | null;
  roles: { code: string } | Array<{ code: string }> | null;
}

interface RawCcPermissionRow {
  access_level: string;
  region_id: string | null;
  allow_area_scope: boolean;
  allow_buddy_scope: boolean;
  regions: { code: string } | Array<{ code: string }> | null;
}

function isRoleCode(value: string): value is RoleCode {
  return (ROLE_CODES as readonly string[]).includes(value);
}

function extractRelationField<T extends Record<string, string>>(
  relation: T | T[] | null,
  field: keyof T,
): string | null {
  if (!relation) return null;
  if (Array.isArray(relation)) {
    return relation[0]?.[field] ?? null;
  }
  return relation[field] ?? null;
}

export const getSessionUser = cache(
  async function getSessionUser(): Promise<AuthorizedUser | null> {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user: authUser },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !authUser) {
        return null;
      }

      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select(
          'id, employee_code, full_name, email, region_id, team_id, preferred_locale, status, regions(name), teams(name)',
        )
        .eq('id', authUser.id)
        .maybeSingle<RawProfileRow>();

      if (profileError || !profileData || profileData.status !== 'active') {
        return null;
      }

      const [{ data: userRolesData, error: rolesError }, { data: ccPermData, error: ccPermError }] =
        await Promise.all([
          supabase
            .from('user_roles')
            .select('region_id, team_id, roles(code)')
            .eq('user_id', authUser.id)
            .eq('is_active', true)
            .returns<RawUserRoleRow[]>(),
          supabase
            .from('cc_user_permissions')
            .select('access_level, region_id, allow_area_scope, allow_buddy_scope, regions(code)')
            .eq('user_id', authUser.id)
            .eq('is_active', true)
            .returns<RawCcPermissionRow[]>(),
        ]);

      if (rolesError || !userRolesData) {
        return null;
      }

      const roles: ScopedRoleAssignment[] = [];
      for (const row of userRolesData) {
        const code = extractRelationField(row.roles, 'code');
        if (code && isRoleCode(code)) {
          roles.push({
            roleCode: code,
            regionId: row.region_id,
            teamId: row.team_id,
          });
        }
      }

      const ccPermissions: CommandCenterPermission[] = [];
      if (!ccPermError && ccPermData) {
        for (const row of ccPermData) {
          if (
            row.access_level === 'viewer' ||
            row.access_level === 'pic' ||
            row.access_level === 'manager'
          ) {
            ccPermissions.push({
              accessLevel: row.access_level,
              regionId: row.region_id,
              regionCode: extractRelationField(row.regions, 'code'),
              allowAreaScope: Boolean(row.allow_area_scope),
              allowBuddyScope: Boolean(row.allow_buddy_scope),
            });
          }
        }
      }

      if (roles.length === 0 && ccPermissions.length === 0) {
        return null;
      }

      return {
        id: profileData.id,
        email: profileData.email,
        fullName: profileData.full_name,
        employeeCode: profileData.employee_code,
        regionId: profileData.region_id,
        regionName: extractRelationField(profileData.regions, 'name'),
        teamId: profileData.team_id,
        teamName: extractRelationField(profileData.teams, 'name'),
        preferredLocale: profileData.preferred_locale === 'en-US' ? 'en-US' : 'id-ID',
        status: profileData.status,
        roles,
        ccPermissions,
      };
    } catch {
      // Fail closed if Supabase is unconfigured or unreachable during session validation.
      return null;
    }
  },
);

export async function requireSessionUser(): Promise<AuthorizedUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }
  return user;
}

export async function requireWorkspaceAccess(pathname: string): Promise<AuthorizedUser> {
  const user = await requireSessionUser();
  if (!canAccessUserRoute(user, pathname)) {
    redirect('/unauthorized');
  }
  return user;
}
