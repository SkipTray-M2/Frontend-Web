export type PaymentIntentStatus =
  | 'INITIATED'
  | 'CONFIRMED'
  | 'FAILED'
  | 'EXPIRED'
  | 'REFUND_REQUIRED';

export type PaymentProvider = 'CASHFREE' | 'ZOHO_PAY';

export interface PaymentIntentRecord {
  id: string;
  canteen_id: string;
  canteen_name: string;
  user_id: string;
  provider: PaymentProvider;
  provider_order_id: string;
  amount_paise: number;
  currency: string;
  status: PaymentIntentStatus;
  order_id: string | null;
  expires_at: string;
  created_at: string;
}
