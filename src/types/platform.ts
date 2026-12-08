import type { ProvisioningAuditAction, UserRole } from './enums';

export interface RecentProvisioningEventDto {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  tenant_slug?: string;
  actor_id: string | null;
  actor_name?: string | null;
  target_user_id: string | null;
  target_user_name?: string | null;
  action: ProvisioningAuditAction;
  target_role: UserRole | null;
  created_at: string;
  metadata: Record<string, unknown>;
}

export interface PlatformMetricsDto {
  total_tenants: number;
  active_tenants: number;
  suspended_tenants: number;
  total_canteens: number;
  recent_provisioning_events: RecentProvisioningEventDto[];
}
