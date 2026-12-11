import type { OrderStatus } from './enums';
import type { PaymentIntentStatus } from './payments';

export interface KitchenOrderItemDto {
  id: string;
  menu_item_id: string;
  name?: string;
  item_name?: string;
  quantity: number;
  is_veg?: boolean;
  veg_non_veg?: string;
  notes?: string | null;
}

export interface KitchenOrderDto {
  id: string;
  canteen_id: string;
  order_number: number;
  status: OrderStatus;
  payment_intent_id?: string | null;
  pickup_time: string;
  target_ready_by_time: string;
  estimated_prep_minutes?: number | null;
  estimated_ready_at?: string | null;
  is_takeaway: boolean;
  created_at: string;
  updated_at?: string;
  items: KitchenOrderItemDto[];
  customer_name?: string | null;
  otp_locked?: boolean;
  otp_attempts_remaining?: number;
  rejection_reason?: string | null;
  payment_status?: PaymentIntentStatus | 'PAID' | string;
  payment_provider?: string | null;
  provider_order_id?: string | null;
}

export interface KitchenQueueResponse {
  canteen_id: string;
  canteen_name?: string;
  estimated_wait_minutes?: number;
  metrics?: {
    estimated_wait_minutes?: number;
  };
  active_count: number;
  orders: KitchenOrderDto[];
}

export interface UpdateOrderStatusRequest {
  status: OrderStatus;
  cancellation_reason?: string;
}

export interface BatchPrepareRequest {
  order_ids: string[];
}

export interface BatchPrepareResponse {
  order_ids: string[];
  status: 'PREPARING';
}

export interface BroadcastDelayRequest {
  slot_label: string;
  delay_minutes: number;
  reason: string;
}

export interface BroadcastDelayResponse {
  notified_count?: number;
  notifications_attempted?: number;
  affected_orders_count?: number;
  slot_label: string;
  delay_minutes: number;
}

export interface VerifyPickupRequest {
  order_id?: string;
  otp?: string;
  otp_code?: string;
  qr_token?: string;
  preview_only?: boolean;
}

export interface VerifyPickupResponse {
  order_id: string;
  order_number: number;
  status: 'READY' | 'COLLECTED' | 'COMPLETED' | string;
  collected_at: string | null;
  otp_used_at?: string | null;
  is_takeaway: boolean;
  pickup_time?: string | null;
  estimated_prep_minutes?: number | null;
  estimated_ready_at?: string | null;
  customer_name?: string | null;
  items: KitchenOrderItemDto[];
  payment_status?: PaymentIntentStatus | 'PAID' | string;
  payment_provider?: string | null;
  payment_intent_id?: string | null;
}

export interface OverrideCollectionRequest {
  id_verified: boolean;
  reason: string;
}

export interface ResetOtpAttemptsResponse {
  order_id: string;
  otp_locked: false;
  attempts_remaining: number;
}
