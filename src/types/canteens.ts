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

export type VegNonVeg = 'VEG' | 'NON_VEG' | 'EGG';

export interface MenuItemDto {
  id: string;
  tenant_id?: string;
  canteen_id: string;
  name: string;
  short_description: string | null;
  description?: string | null;
  image_url?: string | null;
  category: string;
  price: number | string;
  is_veg?: boolean;
  veg_non_veg?: VegNonVeg | string;
  prep_time_minutes?: number;
  gst_rate_percent?: number | string | null;
  hsn_code?: string | null;
  inv_product_id?: string | null;
  is_sold_out: boolean;
  is_available?: boolean;
  is_special: boolean;
  special_tag: string | null;
  special_expires_at: string | null;
  stock_quantity?: number | null;
  updated_at?: string;
}

export interface UpsertMenuItemRequest {
  name: string;
  price: number;
  veg_non_veg: VegNonVeg;
  category: string;
  prep_time_minutes: number;
  gst_rate_percent?: number | null;
  hsn_code?: string | null;
  inv_product_id?: string | null;
  is_sold_out?: boolean;
  short_description?: string | null;
  description?: string;
}

export interface UpdateSpecialRequest {
  is_special: boolean;
  special_tag?: string | null;
  special_expires_at?: string | null;
}

export interface UpdateSoldOutRequest {
  is_sold_out: boolean;
}
