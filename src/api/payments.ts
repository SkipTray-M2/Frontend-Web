import { apiRequest } from '../core/api';
import type { PaginatedResponse } from '../types/common';
import type {
  ListTenantPaymentIntentsQuery,
  PaymentIntentDto,
  PaymentIntentListResponse,
  PaymentIntentStatus,
} from '../types/payments';

export interface PaymentIntentStatusResponse {
  intent_id: string;
  status: PaymentIntentStatus;
  order_id: string | null;
}

function normalizePaymentIntent(
  raw: Partial<PaymentIntentDto> & { id?: string; intent_id?: string; payment_intent_id?: string },
): PaymentIntentDto {
  const intentId = raw.intent_id ?? raw.payment_intent_id ?? raw.id ?? '';
  return {
    id: raw.id ?? intentId,
    intent_id: intentId,
    payment_intent_id: raw.payment_intent_id ?? intentId,
    provider_order_id: raw.provider_order_id ?? null,
    canteen_id: raw.canteen_id ?? null,
    canteen_name: raw.canteen_name ?? '—',
    user_id: raw.user_id,
    amount_paise: typeof raw.amount_paise === 'number' ? raw.amount_paise : 0,
    currency: raw.currency,
    provider: raw.provider ?? 'UPI',
    status: raw.status ?? 'INITIATED',
    order_id: raw.order_id ?? null,
    expires_at: raw.expires_at,
    created_at: raw.created_at ?? '',
  };
}

export async function listTenantPaymentIntents(
  query: ListTenantPaymentIntentsQuery = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<PaymentIntentDto>> {
  const statusFilter = query.status && query.status !== 'ALL' ? query.status : undefined;
  const response = await apiRequest<PaymentIntentListResponse>('/api/v1/payments/intents', {
    query: {
      status: statusFilter,
      canteen_id: query.canteen_id,
      page: query.page,
    },
    signal,
  });

  if (Array.isArray(response)) {
    const normalized = response.map(normalizePaymentIntent);
    return {
      count: normalized.length,
      next: null,
      previous: null,
      page: 1,
      page_size: normalized.length || 20,
      results: normalized,
    };
  }

  return {
    ...response,
    results: response.results.map(normalizePaymentIntent),
  };
}

export function getPaymentIntentStatus(intentId: string): Promise<PaymentIntentStatusResponse> {
  return apiRequest<PaymentIntentStatusResponse>(`/api/v1/payments/intents/${intentId}/status`);
}
