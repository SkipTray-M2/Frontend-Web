export interface TenantSettingsDto {
  display_name: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color?: string | null;
  timezone: string;
  slug?: string;
  is_active?: boolean | null;
  tenant_is_active?: boolean | null;
}

export interface TenantDto {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  created_at: string;
  settings: TenantSettingsDto;
  active_canteen_count: number;
  canteen_count: number;
  active_profiles_count: number;
}

export interface CreateTenantRequest {
  name: string;
  slug: string;
  display_name: string;
  logo_url?: string | null;
  primary_color: string;
  secondary_color?: string | null;
  timezone: string;
}

export interface UpdateTenantSettingsRequest {
  display_name: string;
  logo_url?: string | null;
  primary_color: string;
  secondary_color?: string | null;
  timezone: string;
}

export interface PatchSuperAdminTenantRequest {
  tenant_settings: UpdateTenantSettingsRequest;
}

export interface ToggleTenantStatusRequest {
  is_active: boolean;
}

export interface TenantStatusResponseDto {
  id: string;
  is_active: boolean;
  updated_at?: string;
}

export interface ListTenantsQuery {
  q?: string;
  is_active?: boolean;
  page?: number;
}
