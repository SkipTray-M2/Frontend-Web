import type { PaginatedResponse } from './common';
import type { UserRole } from './enums';

export interface MeProfileDto {
  id: string;
  name: string;
  email?: string;
  role: UserRole;
  tenant_id: string | null;
  canteen_id: string | null;
  must_change_password: boolean;
  avatar_url: string | null;
}

export interface UniAdminDto {
  id: string;
  name: string;
  email: string;
  tenant_id: string;
  tenant_name: string;
  tenant_slug: string;
  must_change_password: boolean;
  created_at: string;
}

export interface ProvisionUniAdminRequest {
  tenant_id: string;
  name: string;
  email: string;
  password: string;
}

export interface ProvisionUniAdminResponse {
  id: string;
  name: string;
  email: string;
  role: 'UNI_ADMIN';
  tenant_id: string;
  canteen_id: null;
  must_change_password: true;
  created_at: string;
}

export type UniAdminListResponse = PaginatedResponse<UniAdminDto> | UniAdminDto[];

export interface ChangePasswordRequest {
  new_password: string;
}

export interface ChangePasswordResponse {
  must_change_password: boolean;
}
