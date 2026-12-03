import { apiRequest } from '../core/api';
import { resolveTenantSlug } from '../core/tenant/tenantResolution';
import type {
  CanteenAdminSummaryDto,
  CanteenDto,
  CreateCanteenRequest,
} from '../types/canteens';
import type { PaginatedResponse } from '../types/common';

interface RawCanteenDto extends Omit<CanteenDto, 'canteen_admin' | 'open_orders_count'> {
  canteen_admin?: CanteenAdminSummaryDto | null;
  canteen_admin_id?: string | null;
  canteen_admin_name?: string | null;
  canteen_admin_email?: string | null;
  open_orders_count?: number;
  active_orders_count?: number;
}

function normalizeCanteen(raw: RawCanteenDto): CanteenDto {
  const admin: CanteenAdminSummaryDto | null =
    raw.canteen_admin ??
    (raw.canteen_admin_name
      ? {
          id: raw.canteen_admin_id ?? '',
          name: raw.canteen_admin_name,
          email: raw.canteen_admin_email ?? '',
        }
      : null);

  return {
    id: raw.id,
    tenant_id: raw.tenant_id,
    name: raw.name,
    code: raw.code,
    is_active: raw.is_active,
    canteen_admin: admin,
    open_orders_count: raw.open_orders_count ?? raw.active_orders_count ?? 0,
    created_at: raw.created_at,
  };
}

export async function listCanteens(signal?: AbortSignal): Promise<CanteenDto[]> {
  const response = await apiRequest<PaginatedResponse<RawCanteenDto> | RawCanteenDto[]>(
    '/api/v1/canteens/',
    {
      tenantSlug: resolveTenantSlug(),
      signal,
    },
  );
  const items = Array.isArray(response) ? response : response.results;
  return items.map(normalizeCanteen);
}

export async function createCanteen(payload: CreateCanteenRequest): Promise<CanteenDto> {
  const res = await apiRequest<RawCanteenDto>('/api/v1/canteens/', {
    method: 'POST',
    body: payload,
    tenantSlug: resolveTenantSlug(),
  });
  return normalizeCanteen(res);
}

export function deleteCanteen(canteenId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/canteens/${canteenId}`, {
    method: 'DELETE',
    tenantSlug: resolveTenantSlug(),
  });
}
