import type { PaginatedResponse } from './common';

export type PaymentIntentStatus =
  | 'INITIATED'
  | 'CONFIRMED'
  | 'FAILED'
  | 'EXPIRED'
  | 'REFUND_REQUIRED';

export type PaymentProvider = 'CASHFREE' | 'ZOHO_PAY' | string;

export interface PaymentIntentDto {
  id: string;
  intent_id: string;
  payment_intent_id: string;
  provider_order_id: string | null;
  canteen_id?: string | null;
  canteen_name: string;
  user_id?: string;
  amount_paise: number;
  currency?: string;
  provider: PaymentProvider;
  status: PaymentIntentStatus;
  order_id: string | null;
  expires_at?: string;
  created_at: string;
}

export type PaymentIntentRecord = PaymentIntentDto;

export interface ListTenantPaymentIntentsQuery {
  status?: PaymentIntentStatus | 'ALL' | '';
  canteen_id?: string;
  page?: number;
}

export type PaymentIntentListResponse =
  | PaginatedResponse<PaymentIntentDto>
  | PaymentIntentDto[];
