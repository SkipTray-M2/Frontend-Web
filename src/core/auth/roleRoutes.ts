import type { UserRole } from '../../types/enums';

export const WEB_PORTAL_ROLES: readonly UserRole[] = [
  'SUPER_ADMIN',
  'UNI_ADMIN',
  'STAFF',
  'CANTEEN_ADMIN',
] as const;

export const ROLE_HOME_PATHS: Partial<Record<UserRole, string>> = {
  SUPER_ADMIN: '/super-admin',
  UNI_ADMIN: '/uni-admin',
  STAFF: '/staff',
  CANTEEN_ADMIN: '/canteen-admin',
};

export function isWebPortalRole(role: UserRole): boolean {
  return WEB_PORTAL_ROLES.includes(role);
}

export function getHomePathForRole(role: UserRole): string | null {
  return ROLE_HOME_PATHS[role] ?? null;
}
