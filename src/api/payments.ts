import { apiRequest } from '../core/api';
import type { PaginatedResponse } from '../types/common';
import type {
  ListTenantPaymentIntentsQuery,
  PaymentIntentDto,
  PaymentIntentListResponse,
} from '../types/payments';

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
    amount_paise: typeof raw.amount_paise === 'number' ? raw.amount_paise : 0,
    provider: raw.provider ?? 'UPI',
    status: raw.status ?? 'INITIATED',
    order_id: raw.order_id ?? null,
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
