import { apiRequest } from '../core/api';
import type {
  ProvisioningAuditLogDto,
  ProvisioningAuditQuery,
  SecurityAuditLogDto,
  SecurityAuditQuery,
  StrikeAuditLogDto,
  StrikeAuditQuery,
} from '../types/audit';
import type { PaginatedResponse } from '../types/common';

export function listProvisioningAudit(
  query: ProvisioningAuditQuery = {},
  signal?: AbortSignal,
  tenantSlug?: string | null,
): Promise<PaginatedResponse<ProvisioningAuditLogDto>> {
  return apiRequest<PaginatedResponse<ProvisioningAuditLogDto>>('/api/v1/audit/provisioning', {
    query: {
      tenant_id: query.tenant_id,
      action: query.action,
      page: query.page,
    },
    tenantSlug,
    signal,
  });
}

export function listSecurityAudit(
  query: SecurityAuditQuery = {},
  signal?: AbortSignal,
  tenantSlug?: string | null,
): Promise<PaginatedResponse<SecurityAuditLogDto>> {
  return apiRequest<PaginatedResponse<SecurityAuditLogDto>>('/api/v1/audit/security', {
    query: {
      tenant_id: query.tenant_id,
      canteen_id: query.canteen_id,
      action_type: query.action_type,
      page: query.page,
    },
    tenantSlug,
    signal,
  });
}

export function listStrikeAudit(
  query: StrikeAuditQuery = {},
  signal?: AbortSignal,
  tenantSlug?: string | null,
): Promise<PaginatedResponse<StrikeAuditLogDto>> {
  return apiRequest<PaginatedResponse<StrikeAuditLogDto>>('/api/v1/audit/strikes', {
    query: {
      q: query.q,
      page: query.page,
    },
    tenantSlug,
    signal,
  });
}
