import type { PaginatedResponse } from './common';

export type PaymentIntentStatus =
  | 'INITIATED'
  | 'CONFIRMED'
  | 'FAILED'
  | 'EXPIRED'
  | 'REFUND_REQUIRED';

export type PaymentProvider = 'ZOHO_PAY';

export const ACTIVE_PAYMENT_PROVIDER: PaymentProvider = 'ZOHO_PAY';

export interface PaymentIntentRecord {
  id: string;
  canteen_id: string;
  canteen_name: string;
  user_id: string;
  provider: PaymentProvider;
  provider_order_id: string;
  transaction_reference_number?: string | null;
  amount_paise: number;
  subtotal_paise?: number | null;
  gst_rate_percent?: number | string | null;
  gst_amount_paise?: number | null;
  cgst_paise?: number | null;
  sgst_paise?: number | null;
  igst_paise?: number | null;
  is_tax_inclusive?: boolean | null;
  currency: string;
  status: PaymentIntentStatus;
  order_id: string | null;
  expires_at: string;
  created_at: string;
}

export interface PaymentIntentLedgerDto {
  id: string;
  intent_id: string;
  canteen_id: string;
  canteen_name: string;
  user_id: string;
  provider: PaymentProvider | string;
  provider_order_id: string;
  transaction_reference_number: string | null;
  amount_paise: number;
  subtotal_paise: number | null;
  gst_rate_percent: number | string | null;
  gst_amount_paise: number | null;
  cgst_paise: number | null;
  sgst_paise: number | null;
  igst_paise: number | null;
  is_tax_inclusive: boolean | null;
  currency: string;
  status: PaymentIntentStatus | string;
  order_id: string | null;
  expires_at: string | null;
  created_at: string;
}

export type PaginatedPaymentLedgerResponse = PaginatedResponse<PaymentIntentLedgerDto>;

export interface PaymentLedgerQuery {
  status?: PaymentIntentStatus | '';
  canteen_id?: string;
  q?: string;
  page?: number;
  page_size?: number;
}
