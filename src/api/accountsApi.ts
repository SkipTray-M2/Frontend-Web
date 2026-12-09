import { apiRequest } from '../core/api';
import type {
  CanteenAdminDto,
  CompletePasswordSetupRequest,
  ConsumerStrikeDto,
  MeProfileDto,
  ProvisionCanteenAdminRequest,
  ProvisionCanteenAdminResponse,
  ProvisionStaffRequest,
  ProvisionStaffResponse,
  ProvisionUniAdminRequest,
  ProvisionUniAdminResponse,
  ResetStrikesRequest,
  StaffAccountDto,
  StrikesQuery,
  UniAdminDto,
  UniAdminListResponse,
} from '../types/accounts';
import type { PaginatedResponse } from '../types/common';

export function getMe(signal?: AbortSignal): Promise<MeProfileDto> {
  return apiRequest<MeProfileDto>('/api/v1/accounts/me', {
    signal,
  });
}

export function completePasswordSetup(
  payload: CompletePasswordSetupRequest,
): Promise<{ must_change_password: false }> {
  return apiRequest<{ must_change_password: false }>('/api/v1/accounts/complete-password-setup', {
    method: 'POST',
    body: payload,
  });
}

function normalizeUniAdmin(raw: UniAdminDto): UniAdminDto {
  return {
    ...raw,
    name: raw.name || raw.full_name || '',
  };
}

export interface ListUniAdminsParams {
  tenantId?: string;
  page?: number;
}

export async function listUniAdmins(
  params: ListUniAdminsParams = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<UniAdminDto>> {
  const endpoint = params.tenantId
    ? `/api/v1/super-admin/tenants/${params.tenantId}/uni-admins`
    : '/api/v1/accounts/uni-admins';
  const response = await apiRequest<UniAdminListResponse>(endpoint, {
    query: params.page ? { page: params.page } : undefined,
    omitTenantHeader: true,
    signal,
  });

  if (Array.isArray(response)) {
    const normalized = response.map(normalizeUniAdmin);
    return {
      count: normalized.length,
      next: null,
      previous: null,
      page: params.page ?? 1,
      page_size: normalized.length || 20,
      results: normalized,
    };
  }
  return {
    ...response,
    results: response.results.map(normalizeUniAdmin),
  };
}

export function provisionUniAdmin(
  tenantId: string,
  payload: ProvisionUniAdminRequest,
): Promise<ProvisionUniAdminResponse> {
  const body: ProvisionUniAdminRequest = {
    email: payload.email,
    name: payload.name,
    ...(payload.password ? { password: payload.password } : {}),
  };
  return apiRequest<ProvisionUniAdminResponse>(
    `/api/v1/super-admin/tenants/${tenantId}/uni-admins`,
    {
      method: 'POST',
      body,
      omitTenantHeader: true,
    },
  );
}

export function provisionCanteenAdmin(
  payload: ProvisionCanteenAdminRequest,
): Promise<ProvisionCanteenAdminResponse> {
  const body: ProvisionCanteenAdminRequest = {
    canteen_id: payload.canteen_id,
    name: payload.name,
    email: payload.email,
    ...(payload.password ? { password: payload.password } : {}),
  };
  return apiRequest<ProvisionCanteenAdminResponse>('/api/v1/accounts/provision-canteen-admin', {
    method: 'POST',
    body,
  });
}

export async function listCanteenAdmins(
  params: { canteen_id?: string; page?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<CanteenAdminDto>> {
  const response = await apiRequest<PaginatedResponse<CanteenAdminDto> | CanteenAdminDto[]>(
    '/api/v1/accounts/canteen-admins/',
    {
      query: {
        canteen_id: params.canteen_id,
        page: params.page,
      },
      signal,
    },
  );
  if (Array.isArray(response)) {
    return {
      count: response.length,
      next: null,
      previous: null,
      page: params.page ?? 1,
      page_size: response.length || 20,
      results: response,
    };
  }
  return response;
}

export async function listConsumerStrikes(
  query: StrikesQuery = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<ConsumerStrikeDto>> {
  const response = await apiRequest<PaginatedResponse<ConsumerStrikeDto> | ConsumerStrikeDto[]>(
    '/api/v1/accounts/strikes',
    {
      query: {
        q: query.q,
        suspended_only: query.suspended_only,
        page: query.page,
      },
      signal,
    },
  );
  if (Array.isArray(response)) {
    return {
      count: response.length,
      next: null,
      previous: null,
      page: 1,
      page_size: response.length || 20,
      results: response,
    };
  }
  return response;
}

export function resetConsumerStrikes(
  userId: string,
  payload: ResetStrikesRequest,
): Promise<ConsumerStrikeDto> {
  return apiRequest<ConsumerStrikeDto>(`/api/v1/accounts/${userId}/reset-strikes`, {
    method: 'POST',
    body: payload,
  });
}

export async function listStaffAccounts(signal?: AbortSignal): Promise<StaffAccountDto[]> {
  const response = await apiRequest<PaginatedResponse<StaffAccountDto> | StaffAccountDto[]>(
    '/api/v1/accounts/staff',
    { signal },
  );
  return Array.isArray(response) ? response : response.results;
}

export function provisionStaff(payload: ProvisionStaffRequest): Promise<ProvisionStaffResponse> {
  const body: ProvisionStaffRequest = {
    name: payload.name,
    email: payload.email,
    ...(payload.password ? { password: payload.password } : {}),
    ...(payload.canteen_id ? { canteen_id: payload.canteen_id } : {}),
  };
  return apiRequest<ProvisionStaffResponse>('/api/v1/accounts/provision-staff', {
    method: 'POST',
    body,
  });
}
