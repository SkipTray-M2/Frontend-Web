import { apiRequest } from '../core/api';
import type { PaginatedResponse } from '../types/common';
import type {
  PaginatedPaymentLedgerResponse,
  PaymentIntentLedgerDto,
  PaymentIntentRecord,
  PaymentIntentStatus,
  PaymentLedgerQuery,
} from '../types/payments';

export interface ListTenantPaymentIntentsParams {
  status?: PaymentIntentStatus | '';
  canteen_id?: string;
  q?: string;
  page?: number;
  page_size?: number;
}

export interface ListTenantPaymentIntentsResponse {
  results: PaymentIntentRecord[];
  count: number;
  next?: string | null;
  previous?: string | null;
  page?: number;
  page_size?: number;
}

export interface PaymentIntentStatusResponse {
  intent_id: string;
  status: PaymentIntentStatus;
  order_id: string | null;
}

/**
 * Returns true only when the authoritative payment intent status is CONFIRMED.
 */
export function isVerifiedPaidStatus(status: PaymentIntentStatus | string | null | undefined): boolean {
  return status === 'CONFIRMED';
}

/**
 * Lists tenant-scoped payment intents using the shared authenticated HTTP client.
 */
export async function listTenantPaymentIntents(
  params?: ListTenantPaymentIntentsParams,
  signal?: AbortSignal,
): Promise<ListTenantPaymentIntentsResponse> {
  const response = await apiRequest<
    ListTenantPaymentIntentsResponse | PaginatedResponse<PaymentIntentRecord> | PaymentIntentRecord[]
  >('/api/v1/payments/intents/', {
    query: params
      ? {
          status: params.status || undefined,
          canteen_id: params.canteen_id || undefined,
          q: params.q || undefined,
          page: params.page,
          page_size: params.page_size,
        }
      : undefined,
    signal,
  });

  if (Array.isArray(response)) {
    return {
      results: response,
      count: response.length,
      next: null,
      previous: null,
      page: params?.page ?? 1,
      page_size: params?.page_size ?? (response.length || 10),
    };
  }

  return response;
}

/**
 * Fetches the settlement status and linked order reference for a single payment intent.
 */
export function getPaymentIntentStatus(
  intentId: string,
  signal?: AbortSignal,
): Promise<PaymentIntentStatusResponse> {
  return apiRequest<PaymentIntentStatusResponse>(`/api/v1/payments/intents/${intentId}/status`, {
    signal,
  });
}

function mapIntentRecordToLedgerDto(raw: PaymentIntentRecord): PaymentIntentLedgerDto {
  return {
    id: raw.id,
    intent_id: raw.id,
    canteen_id: raw.canteen_id,
    canteen_name: raw.canteen_name,
    user_id: raw.user_id,
    provider: raw.provider,
    provider_order_id: raw.provider_order_id,
    transaction_reference_number: raw.transaction_reference_number ?? null,
    amount_paise: raw.amount_paise,
    subtotal_paise: typeof raw.subtotal_paise === 'number' ? raw.subtotal_paise : null,
    gst_rate_percent: raw.gst_rate_percent ?? null,
    gst_amount_paise: typeof raw.gst_amount_paise === 'number' ? raw.gst_amount_paise : null,
    cgst_paise: typeof raw.cgst_paise === 'number' ? raw.cgst_paise : null,
    sgst_paise: typeof raw.sgst_paise === 'number' ? raw.sgst_paise : null,
    igst_paise: typeof raw.igst_paise === 'number' ? raw.igst_paise : null,
    is_tax_inclusive: typeof raw.is_tax_inclusive === 'boolean' ? raw.is_tax_inclusive : null,
    currency: raw.currency || 'INR',
    status: raw.status,
    order_id: raw.order_id ?? null,
    expires_at: raw.expires_at ?? null,
    created_at: raw.created_at,
  };
}

export async function listPaymentSettlementLedger(
  query: PaymentLedgerQuery = {},
  signal?: AbortSignal,
): Promise<PaginatedPaymentLedgerResponse> {
  const response = await listTenantPaymentIntents(
    {
      status: query.status || undefined,
      canteen_id: query.canteen_id || undefined,
      q: query.q || undefined,
      page: query.page,
      page_size: query.page_size,
    },
    signal,
  );

  return {
    count: response.count,
    next: response.next ?? null,
    previous: response.previous ?? null,
    page: response.page ?? query.page ?? 1,
    page_size: response.page_size ?? query.page_size ?? 10,
    results: response.results.map(mapIntentRecordToLedgerDto),
  };
}

export function formatPaymentAmount(
  amountPaise: number | null | undefined,
  currency = 'INR',
): string {
  if (typeof amountPaise === 'number') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      minimumFractionDigits: 2,
    }).format(amountPaise / 100);
  }
  return '—';
}
