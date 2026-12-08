import { apiRequest } from '../core/api';
import type { PaymentIntentRecord, PaymentIntentStatus } from '../types/payments';

export interface ListTenantPaymentIntentsParams {
  status?: PaymentIntentStatus;
  canteen_id?: string;
  page?: number;
}

export interface ListTenantPaymentIntentsResponse {
  results: PaymentIntentRecord[];
  count: number;
}

export interface PaymentIntentStatusResponse {
  intent_id: string;
  status: PaymentIntentStatus;
  order_id: string | null;
}

/**
 * Lists tenant-scoped payment intents using the shared authenticated HTTP client.
 */
export function listTenantPaymentIntents(
  params?: ListTenantPaymentIntentsParams,
): Promise<ListTenantPaymentIntentsResponse> {
  return apiRequest<ListTenantPaymentIntentsResponse>('/api/v1/payments/intents', {
    query: params
      ? {
          status: params.status,
          canteen_id: params.canteen_id,
          page: params.page,
        }
      : undefined,
  });
}

/**
 * Fetches the settlement status and linked order reference for a single payment intent.
 */
export function getPaymentIntentStatus(
  intentId: string,
): Promise<PaymentIntentStatusResponse> {
  return apiRequest<PaymentIntentStatusResponse>(`/api/v1/payments/intents/${intentId}/status`);
}
