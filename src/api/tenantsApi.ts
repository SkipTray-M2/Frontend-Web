import { apiRequest } from '../core/api';
import type { PaginatedResponse } from '../types/common';
import type {
  CreateTenantRequest,
  ListTenantsQuery,
  TenantDto,
  TenantSettingsDto,
  TenantStatusResponseDto,
  UpdateTenantSettingsRequest,
} from '../types/tenants';

function normalizeTenant(raw: TenantDto & { tenant_settings?: TenantSettingsDto }): TenantDto {
  const settings = raw.settings ?? raw.tenant_settings ?? {
    display_name: raw.name,
    logo_url: null,
    primary_color: '#4F46E5',
    timezone: 'Asia/Kolkata',
  };
  return {
    ...raw,
    settings,
  };
}

export async function listTenants(
  query: ListTenantsQuery = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<TenantDto>> {
  const res = await apiRequest<PaginatedResponse<TenantDto>>('/api/v1/tenants/', {
    query: {
      q: query.q,
      is_active: query.is_active,
      page: query.page,
    },
    omitTenantHeader: true,
    signal,
  });
  return {
    ...res,
    results: res.results.map(normalizeTenant),
  };
}

export async function listAllTenantsSummary(signal?: AbortSignal): Promise<TenantDto[]> {
  const all: TenantDto[] = [];
  let page = 1;
  const maxPages = 20;

  while (page <= maxPages) {
    const res = await listTenants({ page }, signal);
    all.push(...res.results);
    if (!res.next || res.results.length === 0) break;
    page += 1;
  }

  return all;
}

export async function createTenant(payload: CreateTenantRequest): Promise<TenantDto> {
  const res = await apiRequest<TenantDto>('/api/v1/tenants/', {
    method: 'POST',
    body: payload,
    omitTenantHeader: true,
  });
  return normalizeTenant(res);
}

export function updateTenantSettings(
  tenantId: string,
  payload: UpdateTenantSettingsRequest,
): Promise<TenantSettingsDto> {
  return apiRequest<TenantSettingsDto>(`/api/v1/tenants/${tenantId}/settings`, {
    method: 'PATCH',
    body: payload,
    omitTenantHeader: true,
  });
}

export function getCurrentTenantSettings(
  tenantSlug?: string | null,
  options?: { skipUnauthorizedRedirect?: boolean; signal?: AbortSignal },
): Promise<TenantSettingsDto> {
  return apiRequest<TenantSettingsDto>('/api/v1/tenants/current/settings', {
    tenantSlug,
    skipUnauthorizedRedirect: options?.skipUnauthorizedRedirect,
    signal: options?.signal,
  });
}

export function updateCurrentTenantSettings(
  payload: UpdateTenantSettingsRequest,
): Promise<TenantSettingsDto> {
  return apiRequest<TenantSettingsDto>('/api/v1/tenants/current/settings', {
    method: 'PUT',
    body: payload,
  });
}

export function toggleTenantStatus(
  tenantId: string,
  isActive: boolean,
): Promise<TenantStatusResponseDto> {
  return apiRequest<TenantStatusResponseDto>(`/api/v1/tenants/${tenantId}/status`, {
    method: 'PATCH',
    body: { is_active: isActive },
    omitTenantHeader: true,
  });
}

export function deleteTenant(tenantId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/tenants/${tenantId}`, {
    method: 'DELETE',
    omitTenantHeader: true,
  });
}
