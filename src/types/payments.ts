import type { PaginatedResponse } from './common';

export type PaymentIntentStatus =
  | 'INITIATED'
  | 'CONFIRMED'
  | 'FAILED'
  | 'EXPIRED'
  | 'REFUND_REQUIRED';

export interface PaymentIntentDto {
  id: string;
  intent_id: string;
  payment_intent_id: string;
  provider_order_id: string | null;
  canteen_id?: string | null;
  canteen_name: string;
  amount_paise: number;
  provider: string;
  status: PaymentIntentStatus;
  order_id: string | null;
  created_at: string;
}

export interface ListTenantPaymentIntentsQuery {
  status?: PaymentIntentStatus | 'ALL' | '';
  page?: number;
}

export type PaymentIntentListResponse =
  | PaginatedResponse<PaymentIntentDto>
  | PaymentIntentDto[];
