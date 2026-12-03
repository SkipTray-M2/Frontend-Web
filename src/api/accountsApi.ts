import { apiRequest } from '../core/api';
import type {
  CompletePasswordSetupRequest,
  ConsumerStrikeDto,
  MeProfileDto,
  ProvisionCanteenAdminRequest,
  ProvisionCanteenAdminResponse,
  ProvisionUniAdminRequest,
  ProvisionUniAdminResponse,
  ResetStrikesRequest,
  StrikesQuery,
  UniAdminDto,
  UniAdminListResponse,
} from '../types/accounts';
import type { PaginatedResponse } from '../types/common';

export function getMe(signal?: AbortSignal): Promise<MeProfileDto> {
  return apiRequest<MeProfileDto>('/api/v1/accounts/me', { signal });
}

export function completePasswordSetup(
  payload: CompletePasswordSetupRequest,
): Promise<{ must_change_password: false }> {
  return apiRequest<{ must_change_password: false }>('/api/v1/accounts/complete-password-setup', {
    method: 'POST',
    body: payload,
  });
}

export async function listUniAdmins(
  tenantId?: string,
  signal?: AbortSignal,
): Promise<PaginatedResponse<UniAdminDto>> {
  const response = await apiRequest<UniAdminListResponse>('/api/v1/accounts/uni-admins', {
    query: tenantId ? { tenant_id: tenantId } : undefined,
    omitTenantHeader: true,
    signal,
  });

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

export function provisionUniAdmin(
  payload: ProvisionUniAdminRequest,
): Promise<ProvisionUniAdminResponse> {
  return apiRequest<ProvisionUniAdminResponse>('/api/v1/accounts/provision-uni-admin', {
    method: 'POST',
    body: payload,
    omitTenantHeader: true,
  });
}

export function provisionCanteenAdmin(
  payload: ProvisionCanteenAdminRequest,
): Promise<ProvisionCanteenAdminResponse> {
  return apiRequest<ProvisionCanteenAdminResponse>('/api/v1/accounts/provision-canteen-admin', {
    method: 'POST',
    body: payload,
  });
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
