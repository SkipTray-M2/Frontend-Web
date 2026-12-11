export type InvProductType = 'PACKAGED' | 'PREPARED' | 'RAW_MATERIAL' | 'BEVERAGE';

export interface InvProductDto {
  id: string;
  tenant_id?: string;
  canteen_id: string;
  product_name: string;
  category: string | null;
  product_type: InvProductType;
  sku: string | null;
  purchase_price: number | string;
  selling_price: number | string;
  current_stock: number;
  min_stock: number;
}

export interface CreateInvProductRequest {
  product_name: string;
  product_type: InvProductType;
  selling_price: number;
  current_stock: number;
  min_stock: number;
  category?: string | null;
  sku?: string | null;
  purchase_price?: number;
}

export type StockTransactionType = 'IN' | 'OUT' | 'ADJUSTMENT' | 'WASTE' | 'STOCK_IN' | 'WASTAGE';

export interface StockTransactionDto {
  id: string;
  product_id: string;
  transaction_type: StockTransactionType | string;
  quantity: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface StockMovementRequest {
  product_id: string;
  transaction_type: 'IN' | 'OUT' | 'ADJUSTMENT' | 'WASTE';
  quantity: number;
  notes?: string;
}

export interface StockMovementResponse {
  product: InvProductDto;
  transaction: StockTransactionDto;
}

export interface CanteenStaffDto {
  id: string;
  name: string;
  email?: string | null;
  id_number: string | null;
  role: 'STAFF';
  tenant_id: string;
  canteen_id: string | null;
  must_change_password: boolean;
}

export interface ProvisionCanteenStaffRequest {
  name: string;
  email: string;
  password: string;
  id_number?: string;
}

export interface ProvisionCanteenStaffResponse extends CanteenStaffDto {
  email: string;
}

export type SlotMode = 'FIXED' | 'CUSTOM';

export interface CanteenScheduleDto {
  canteen_id: string;
  is_lunch_enabled: boolean;
  is_sunday_closed: boolean;
  slot_mode: SlotMode;
  service_start_time: string;
  service_end_time: string;
  slot_duration_minutes: number;
  custom_slots: string[];
  disabled_slots: string[];
  slot_capacities: Record<string, number>;
  default_slot_capacity: number;
  max_concurrent_orders: number;
  min_notice_minutes: number;
  order_cutoff_minutes: number;
  kitchen_parallelism: number;
  max_items_per_order?: number | null;
}

export type UpdateCanteenScheduleRequest = Omit<CanteenScheduleDto, 'canteen_id'>;

export type PatchCanteenScheduleRequest = Partial<UpdateCanteenScheduleRequest>;

export interface CanteenTaxConfigDto {
  id?: string;
  tenant_id?: string;
  canteen_id: string;
  gst_rate_percent: number | string;
  is_tax_inclusive: boolean;
  gstin: string | null;
}

export interface UpdateCanteenTaxConfigRequest {
  gst_rate_percent: number;
  is_tax_inclusive: boolean;
  gstin: string | null;
}

export interface CanteenReviewDto {
  id: string;
  order_id: string;
  menu_item_id: string;
  user_id: string;
  rating: number;
  feedback_text: string | null;
  admin_reply: string | null;
  created_at: string;
}

export interface ReplyReviewRequest {
  admin_reply: string;
}

export interface MarkNoShowResponse {
  order: {
    id: string;
    order_number?: number;
    status: string;
  };
  strikes_before: number;
  strikes_after: number;
  suspended_until: string | null;
}
