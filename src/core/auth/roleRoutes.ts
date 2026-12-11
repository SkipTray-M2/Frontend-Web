import type { UserRole } from '../../types/enums';

export const ALLOWED_WEB_ROLES: readonly UserRole[] = [
  'SUPER_ADMIN',
  'UNI_ADMIN',
  'CANTEEN_ADMIN',
  'STAFF',
  'KITCHEN_STAFF',
] as const;

export const WEB_PORTAL_ROLES: readonly UserRole[] = ALLOWED_WEB_ROLES;

export const RESTRICTED_WEB_ROLES: readonly UserRole[] = [
  'STUDENT',
  'TEACHER',
  'GUEST',
] as const;

export const CUSTOMER_MENU_ROLES: readonly UserRole[] = RESTRICTED_WEB_ROLES;

export const MENU_ALLOWED_ROLES: readonly UserRole[] = [
  ...ALLOWED_WEB_ROLES,
  ...CUSTOMER_MENU_ROLES,
] as const;

export const ROLE_HOME_PATHS: Partial<Record<UserRole, string>> = {
  SUPER_ADMIN: '/super-admin',
  UNI_ADMIN: '/uni-admin',
  STAFF: '/staff',
  KITCHEN_STAFF: '/staff',
  CANTEEN_ADMIN: '/canteen-admin',
};

export function isWebPortalRole(role?: string | null): boolean {
  if (!role) return false;
  return ALLOWED_WEB_ROLES.includes(role as UserRole);
}

export function isRestrictedWebRole(role?: string | null): boolean {
  if (!role) return false;
  return RESTRICTED_WEB_ROLES.includes(role as UserRole);
}

export function canAccessCustomerMenu(role?: string | null): boolean {
  if (!role) return false;
  return MENU_ALLOWED_ROLES.includes(role as UserRole);
}

export function isCustomerMenuPath(path: string | null | undefined): boolean {
  if (!path) return false;
  return path === '/menu' || path.startsWith('/menu?') || path.startsWith('/menu/');
}

export function getHomePathForRole(role?: string | null): string | null {
  if (!role) return null;
  return ROLE_HOME_PATHS[role as UserRole] ?? null;
}
