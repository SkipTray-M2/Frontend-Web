export interface AssignedCanteenAdminDto {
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
  assigned_canteen_admin: AssignedCanteenAdminDto | null;
  active_orders_count: number;
  created_at: string;
}

export interface CreateCanteenRequest {
  name: string;
  code: string;
  is_active?: boolean;
}

export interface UpdateCanteenRequest {
  name?: string;
  code?: string;
  is_active?: boolean;
}

export interface MenuItemDto {
  id: string;
  canteen_id: string;
  name: string;
  category: string;
  price: number | string;
  is_veg?: boolean;
  veg_non_veg?: string;
  is_sold_out: boolean;
  is_special: boolean;
  special_tag: string | null;
  special_expires_at: string | null;
  stock_quantity?: number | null;
  updated_at: string;
}

export interface UpdateSpecialRequest {
  is_special: boolean;
  special_tag?: string | null;
  special_expires_at?: string | null;
}

export interface UpdateSoldOutRequest {
  is_sold_out: boolean;
}
