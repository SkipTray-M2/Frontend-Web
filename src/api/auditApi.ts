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

export interface AuditRequestOptions {
  omitTenantHeader?: boolean;
}

export function listProvisioningAudit(
  query: ProvisioningAuditQuery = {},
  signal?: AbortSignal,
  options?: AuditRequestOptions,
): Promise<PaginatedResponse<ProvisioningAuditLogDto>> {
  return apiRequest<PaginatedResponse<ProvisioningAuditLogDto>>('/api/v1/audit/provisioning', {
    query: {
      tenant_id: query.tenant_id,
      action: query.action,
      page: query.page,
    },
    omitTenantHeader: options?.omitTenantHeader,
    signal,
  });
}

export function listSecurityAudit(
  query: SecurityAuditQuery = {},
  signal?: AbortSignal,
  options?: AuditRequestOptions,
): Promise<PaginatedResponse<SecurityAuditLogDto>> {
  return apiRequest<PaginatedResponse<SecurityAuditLogDto>>('/api/v1/audit/security', {
    query: {
      tenant_id: query.tenant_id,
      canteen_id: query.canteen_id,
      action_type: query.action_type,
      page: query.page,
    },
    omitTenantHeader: options?.omitTenantHeader,
    signal,
  });
}

export function listStrikeAudit(
  query: StrikeAuditQuery = {},
  signal?: AbortSignal,
  options?: AuditRequestOptions,
): Promise<PaginatedResponse<StrikeAuditLogDto>> {
  return apiRequest<PaginatedResponse<StrikeAuditLogDto>>('/api/v1/audit/strikes', {
    query: {
      q: query.q,
      action: query.action,
      page: query.page,
    },
    omitTenantHeader: options?.omitTenantHeader,
    signal,
  });
}
