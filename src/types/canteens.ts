export interface CanteenAdminSummaryDto {
  id: string;
  name: string;
  email: string;
}

export interface CanteenDto {
  id: string;
  tenant_id: string;
  name: string;
  code: string;
  is_active: boolean;
  canteen_admin: CanteenAdminSummaryDto | null;
  open_orders_count: number;
  created_at: string;
}

export interface CreateCanteenRequest {
  name: string;
  code: string;
  is_active?: boolean;
}

export interface ProvisionCanteenAdminRequest {
  canteen_id: string;
  name: string;
  email: string;
  password: string;
}

export interface ProvisionCanteenAdminResponse {
  id: string;
  name: string;
  email: string;
  role: 'CANTEEN_ADMIN';
  tenant_id: string;
  canteen_id: string;
  canteen_name?: string;
  must_change_password: true;
  created_at: string;
}
