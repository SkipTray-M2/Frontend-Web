import { apiRequest } from '../core/api';
import type { OrderStatus } from '../types/enums';
import type {
  BatchPrepareRequest,
  BatchPrepareResponse,
  BroadcastDelayRequest,
  BroadcastDelayResponse,
  KitchenOrderDto,
  KitchenQueueResponse,
  OverrideCollectionRequest,
  ResetOtpAttemptsResponse,
  UpdateOrderStatusRequest,
  VerifyPickupRequest,
  VerifyPickupResponse,
} from '../types/orders';

export function getKitchenQueue(
  signal?: AbortSignal,
  params?: { status?: OrderStatus },
): Promise<KitchenQueueResponse> {
  return apiRequest<KitchenQueueResponse>('/api/v1/orders/kitchen-queue', {
    query: params?.status ? { status: params.status } : undefined,
    signal,
  });
}

export function updateOrderStatus(
  orderId: string,
  payload: UpdateOrderStatusRequest,
): Promise<KitchenOrderDto> {
  return apiRequest<KitchenOrderDto>(`/api/v1/orders/${orderId}/status`, {
    method: 'PATCH',
    body: payload,
  });
}

export function batchPrepareOrders(
  payload: BatchPrepareRequest,
): Promise<BatchPrepareResponse> {
  return apiRequest<BatchPrepareResponse>('/api/v1/orders/batch-prepare', {
    method: 'POST',
    body: payload,
  });
}

export function broadcastPrepDelay(
  payload: BroadcastDelayRequest,
): Promise<BroadcastDelayResponse> {
  return apiRequest<BroadcastDelayResponse>('/api/v1/orders/broadcast-delay', {
    method: 'POST',
    body: payload,
  });
}

export function verifyPickup(payload: VerifyPickupRequest): Promise<VerifyPickupResponse> {
  const body: Record<string, unknown> = {
    ...(payload.order_id ? { order_id: payload.order_id } : {}),
    ...(payload.otp_code ?? payload.otp ? { otp_code: payload.otp_code ?? payload.otp } : {}),
    ...(payload.qr_token ? { qr_token: payload.qr_token } : {}),
    ...(payload.preview_only !== undefined ? { preview_only: payload.preview_only } : {}),
  };
  return apiRequest<VerifyPickupResponse>('/api/v1/orders/verify-pickup', {
    method: 'POST',
    body,
  });
}

export function resetOtpAttempts(orderId: string): Promise<ResetOtpAttemptsResponse> {
  return apiRequest<ResetOtpAttemptsResponse>(`/api/v1/orders/${orderId}/reset-otp`, {
    method: 'POST',
  });
}

export function overrideCollection(
  orderId: string,
  payload: OverrideCollectionRequest,
): Promise<VerifyPickupResponse> {
  return apiRequest<VerifyPickupResponse>(`/api/v1/orders/${orderId}/override-collection`, {
    method: 'POST',
    body: payload,
  });
}
