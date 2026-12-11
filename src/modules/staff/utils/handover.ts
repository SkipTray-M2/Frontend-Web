import type { VerifyPickupResponse } from '../../../types/orders';

export type OtpValidationResult =
  | { valid: true; otpCode: string }
  | { valid: false; error: string };

export interface PaymentVerificationSummary {
  isPaid: boolean;
  label: string;
  tone: 'emerald' | 'amber' | 'rose' | 'slate';
  explanation: string;
}

export interface HandoverEligibilityResult {
  canComplete: boolean;
  reason: 'eligible' | 'already_completed' | 'unpaid' | 'ineligible_status';
  explanation: string;
}

const SIX_DIGIT_OTP_REGEX = /^\d{6}$/;

/**
 * Validates that a counter pickup OTP matches the 6-digit numeric format expected by POST /api/v1/orders/verify-pickup.
 */
export function validateOtpCode(raw: string): OtpValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'Enter the 6-digit pickup OTP from the customer.' };
  }
  if (!SIX_DIGIT_OTP_REGEX.test(trimmed)) {
    return { valid: false, error: 'Pickup OTP must be a valid 6-digit numeric code.' };
  }
  return { valid: true, otpCode: trimmed };
}

export function normalizeStatusValue(status?: string | null): string {
  return typeof status === 'string' ? status.trim().toUpperCase() : '';
}

/**
 * Checks whether payment_status is strictly confirmed as PAID or CONFIRMED.
 * Missing, pending, initiated, failed, expired, or refund-required statuses never count as paid.
 */
export function isOrderPaymentPaid(paymentStatus?: string | null): boolean {
  const normalized = normalizeStatusValue(paymentStatus);
  return normalized === 'PAID' || normalized === 'CONFIRMED';
}

export function isOrderAlreadyCompleted(status?: string | null): boolean {
  const normalized = normalizeStatusValue(status);
  return normalized === 'COLLECTED' || normalized === 'COMPLETED';
}

export function getOrderStatusTone(
  status?: string | null,
): 'emerald' | 'amber' | 'rose' | 'indigo' | 'slate' {
  const normalized = normalizeStatusValue(status);
  if (normalized === 'READY') return 'indigo';
  if (normalized === 'COLLECTED' || normalized === 'COMPLETED') return 'emerald';
  if (normalized === 'CANCELLED' || normalized === 'REJECTED' || normalized === 'NO_SHOW') {
    return 'rose';
  }
  return 'amber';
}

export function getPaymentVerificationSummary(
  paymentStatus?: string | null,
  paymentProvider?: string | null,
): PaymentVerificationSummary {
  const normalized = normalizeStatusValue(paymentStatus);
  const providerSuffix = paymentProvider ? ` · ${paymentProvider}` : '';

  if (isOrderPaymentPaid(normalized)) {
    return {
      isPaid: true,
      label: `PAID${providerSuffix}`,
      tone: 'emerald',
      explanation: 'Payment is confirmed as PAID.',
    };
  }

  if (normalized === 'INITIATED' || normalized === 'PENDING') {
    return {
      isPaid: false,
      label: `${normalized}${providerSuffix}`,
      tone: 'amber',
      explanation: `Payment is still ${normalized}. Handover completion is blocked until payment is confirmed as PAID.`,
    };
  }

  if (normalized === 'FAILED' || normalized === 'EXPIRED' || normalized === 'REFUND_REQUIRED') {
    return {
      isPaid: false,
      label: `${normalized}${providerSuffix}`,
      tone: 'rose',
      explanation: `Payment status is ${normalized}. Do not hand over this order.`,
    };
  }

  if (!normalized) {
    return {
      isPaid: false,
      label: 'PAYMENT UNVERIFIED',
      tone: 'amber',
      explanation:
        'Payment status was not confirmed as PAID by the server. Handover completion is blocked.',
    };
  }

  return {
    isPaid: false,
    label: `${normalized}${providerSuffix}`,
    tone: 'rose',
    explanation: `Payment status is ${normalized} (not PAID). Handover completion is blocked until payment is PAID.`,
  };
}

/**
 * Evaluates whether counter staff can mark an order completed after physical handover.
 * Requires confirmed PAID status and a READY order that is not already completed or cancelled.
 */
export function evaluateHandoverEligibility(
  order: Pick<VerifyPickupResponse, 'status' | 'payment_status'>,
): HandoverEligibilityResult {
  const normalizedOrderStatus = normalizeStatusValue(order.status);
  const payment = getPaymentVerificationSummary(order.payment_status);

  if (isOrderAlreadyCompleted(normalizedOrderStatus)) {
    return {
      canComplete: false,
      reason: 'already_completed',
      explanation: `This order is already marked as ${normalizedOrderStatus} and cannot be handed over again.`,
    };
  }

  if (
    normalizedOrderStatus === 'CANCELLED' ||
    normalizedOrderStatus === 'REJECTED' ||
    normalizedOrderStatus === 'NO_SHOW'
  ) {
    return {
      canComplete: false,
      reason: 'ineligible_status',
      explanation: `Order status is ${normalizedOrderStatus}. Cancelled, rejected, or no-show orders cannot be completed.`,
    };
  }

  if (!payment.isPaid) {
    return {
      canComplete: false,
      reason: 'unpaid',
      explanation: payment.explanation,
    };
  }

  if (normalizedOrderStatus && normalizedOrderStatus !== 'READY') {
    return {
      canComplete: false,
      reason: 'ineligible_status',
      explanation: `Order status is currently ${normalizedOrderStatus}. Only READY orders can be completed at the counter.`,
    };
  }

  return {
    canComplete: true,
    reason: 'eligible',
    explanation:
      'Payment is confirmed as PAID and the order is READY. Verify tray contents before marking as completed.',
  };
}
