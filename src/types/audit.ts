import type { ProvisioningAuditAction, SecurityAuditActionType, UserRole } from './enums';

export interface ProvisioningAuditLogDto {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  tenant_slug?: string;
  actor_id: string;
  actor_name?: string;
  target_user_id: string | null;
  target_user_name?: string | null;
  canteen_id: string | null;
  canteen_name?: string | null;
  action: ProvisioningAuditAction;
  target_role: UserRole | string | null;
  ip_address: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface SecurityAuditLogDto {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  tenant_slug?: string;
  canteen_id: string;
  canteen_name?: string;
  order_id: string;
  order_number?: number;
  actor_id: string;
  actor_name?: string;
  action_type: SecurityAuditActionType;
  attempt_count: number;
  ip_address: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ProvisioningAuditQuery {
  tenant_id?: string;
  action?: ProvisioningAuditAction | '';
  page?: number;
}

export interface SecurityAuditQuery {
  tenant_id?: string;
  canteen_id?: string;
  action_type?: SecurityAuditActionType | '';
  page?: number;
}

export interface StrikeAuditLogDto {
  id: string;
  tenant_id: string;
  user_id: string;
  user_name?: string;
  id_number?: string;
  actor_id: string | null;
  actor_name?: string | null;
  action: string;
  strike_count_before?: number;
  strike_count_after?: number;
  reason?: string | null;
  canteen_id?: string | null;
  canteen_name?: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface StrikeAuditQuery {
  q?: string;
  page?: number;
}
