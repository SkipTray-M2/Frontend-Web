import { apiRequest } from '../core/api';
import type {
  MeProfileDto,
  ProvisionUniAdminRequest,
  ProvisionUniAdminResponse,
  UniAdminDto,
  UniAdminListResponse,
} from '../types/accounts';
import type { PaginatedResponse } from '../types/common';

export function getMe(signal?: AbortSignal): Promise<MeProfileDto> {
  return apiRequest<MeProfileDto>('/api/v1/accounts/me', { signal });
}

export async function listUniAdmins(
  tenantId?: string,
  signal?: AbortSignal,
): Promise<PaginatedResponse<UniAdminDto>> {
  const response = await apiRequest<UniAdminListResponse>('/api/v1/accounts/uni-admins', {
    query: tenantId ? { tenant_id: tenantId } : undefined,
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
  });
}
