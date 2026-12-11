import type { OrderStatus } from './enums';
import type { PaymentIntentStatus } from './payments';

export interface KitchenOrderItemDto {
  id: string;
  menu_item_id: string;
  name: string;
  quantity: number;
  is_veg: boolean;
  notes?: string | null;
}

export interface KitchenOrderDto {
  id: string;
  canteen_id: string;
  order_number: number;
  status: OrderStatus;
  pickup_time: string;
  target_ready_by_time: string;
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
  payment_intent_id?: string | null;
  provider_order_id?: string | null;
}

export interface KitchenQueueResponse {
  canteen_id: string;
  canteen_name?: string;
  estimated_wait_minutes: number;
  active_count: number;
  orders: KitchenOrderDto[];
}

export interface UpdateOrderStatusRequest {
  status: OrderStatus;
  rejection_reason?: string;
}

export interface BatchPrepareRequest {
  order_ids: string[];
}

export interface BatchPrepareResponse {
  updated_ids: string[];
  status: 'PREPARING';
}

export interface BroadcastDelayRequest {
  slot_label: string;
  delay_minutes: number;
  reason: string;
}

export interface BroadcastDelayResponse {
  notified_count: number;
  slot_label: string;
  delay_minutes: number;
}

export interface VerifyPickupRequest {
  order_id?: string;
  otp?: string;
  qr_token?: string;
}

export interface VerifyPickupResponse {
  order_id: string;
  order_number: number;
  status: 'COLLECTED';
  collected_at: string;
  is_takeaway: boolean;
  items: KitchenOrderItemDto[];
  customer_name?: string | null;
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
