import type { PaginatedResponse } from './common';
import type { UserRole } from './enums';

export interface MeProfileDto {
  id: string;
  name: string;
  email?: string;
  phone_number?: string | null;
  role: UserRole;
  tenant_id: string | null;
  tenant_slug?: string | null;
  tenant_name?: string | null;
  tenant_is_active?: boolean | null;
  canteen_id: string | null;
  must_change_password: boolean;
  avatar_url: string | null;
}

export interface UpdateMeRequest {
  phone_number: string | null;
}

export interface UniAdminDto {
  id: string;
  name: string;
  full_name?: string;
  email: string;
  tenant_id: string;
  tenant_name: string;
  tenant_slug: string;
  must_change_password: boolean;
  created_at: string;
}

export interface ProvisionUniAdminRequest {
  email: string;
  name: string;
  password?: string;
}

export interface ProvisionUniAdminResponse {
  id: string;
  name?: string;
  full_name?: string;
  email: string;
  role: 'UNI_ADMIN';
  tenant_id: string;
  canteen_id: null;
  must_change_password: true;
  temporary_password?: string;
  created_at: string;
}

export interface CanteenAdminDto {
  id: string;
  name: string;
  email: string;
  role: 'CANTEEN_ADMIN';
  tenant_id: string;
  canteen_id: string;
  canteen: {
    id: string;
    name: string;
    code: string;
    is_active: boolean;
  } | null;
  must_change_password: boolean;
  created_at?: string;
}

export type UniAdminListResponse = PaginatedResponse<UniAdminDto> | UniAdminDto[];

export interface CompletePasswordSetupRequest {
  new_password: string;
}

export interface ProvisionCanteenAdminRequest {
  canteen_id: string;
  name: string;
  email: string;
  password?: string;
}

export interface ProvisionCanteenAdminResponse {
  id: string;
  name: string;
  email: string;
  role: 'CANTEEN_ADMIN';
  tenant_id: string;
  canteen_id: string;
  must_change_password: true;
  temporary_password?: string;
  created_at: string;
}

export interface CanteenAdminDto {
  id: string;
  name: string;
  email: string;
  role: 'CANTEEN_ADMIN';
  tenant_id: string;
  canteen_id: string;
  canteen: {
    id: string;
    name: string;
    code: string;
    is_active: boolean;
  } | null;
  must_change_password: boolean;
  created_at?: string;
}

export interface ConsumerStrikeDto {
  user_id: string;
  name: string;
  id_number: string;
  email: string;
  role: 'STUDENT' | 'TEACHER';
  strike_count: number;
  suspended_until: string | null;
  last_strike_at: string | null;
  last_strike_reason?: string | null;
}

export interface StrikesQuery {
  q?: string;
  suspended_only?: boolean;
  page?: number;
}

export interface ResetStrikesRequest {
  reason: string;
}

export type CampusUserRole = 'STUDENT' | 'TEACHER' | 'GUEST' | 'STAFF' | 'CANTEEN_ADMIN';

export interface CampusUserDto {
  id: string;
  email: string;
  full_name: string;
  name?: string;
  role: CampusUserRole | UserRole;
  canteen_id: string | null;
  canteen_name?: string | null;
  guest_expires_at?: string | null;
  is_expired?: boolean;
  is_active?: boolean;
  must_change_password?: boolean;
  created_at: string;
}

export interface ListCampusUsersQuery {
  q?: string;
  role?: CampusUserRole | '';
  page?: number;
}

export interface CreateCampusUserRequest {
  email: string;
  full_name: string;
  role: CampusUserRole;
  canteen_id?: string | null;
  guest_expires_at?: string;
}

export interface CreateCampusUserResponse extends CampusUserDto {
  temporary_password?: string;
}

export interface BulkCsvRowError {
  row: number;
  email: string;
  reason: string;
}

export interface BulkCsvUploadResponse {
  created_count: number;
  failed_count: number;
  errors: BulkCsvRowError[];
}
