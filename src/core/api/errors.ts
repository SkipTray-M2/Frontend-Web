import type { ApiErrorEnvelope } from '../../types/common';

export const TENANT_INACTIVE_ERROR_CODES = new Set([
  'TENANT_INACTIVE',
  'TENANT_SUSPENDED',
  'TENANT_DISABLED',
  'UNIVERSITY_SUSPENDED',
]);

export function isMaxItemsExceededError(error: unknown): error is AppApiError {
  return (
    error instanceof AppApiError &&
    error.status === 400 &&
    error.code.toUpperCase() === 'MAX_ITEMS_EXCEEDED'
  );
}

export function extractMaxItemsLimit(body?: ApiErrorEnvelope): number | null {
  if (!body) return null;
  const candidates: unknown[] = [body.max_items_per_order, body.allowed_limit, body.limit];
  if (body.details && typeof body.details === 'object') {
    const detailsObj = body.details as Record<string, unknown>;
    candidates.push(
      detailsObj.max_items_per_order,
      detailsObj.allowed_limit,
      detailsObj.limit,
    );
  }
  for (const candidate of candidates) {
    if (typeof candidate === 'number' && Number.isInteger(candidate) && candidate > 0) {
      return candidate;
    }
  }
  return null;
}

export function getMaxItemsExceededLimit(error: unknown): number | null {
  if (!isMaxItemsExceededError(error)) return null;
  return extractMaxItemsLimit(error.details);
}

export function isTenantInactiveError(error: unknown): error is AppApiError {
  return (
    error instanceof AppApiError &&
    error.status === 403 &&
    TENANT_INACTIVE_ERROR_CODES.has(error.code.toUpperCase())
  );
}

export class AppApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ApiErrorEnvelope;

  constructor(status: number, code: string, message: string, details?: ApiErrorEnvelope) {
    super(message);
    this.name = 'AppApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function extractFirstFieldError(value: unknown, keyPath = ''): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    return keyPath ? `${keyPath}: ${trimmed}` : trimmed;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = extractFirstFieldError(item, keyPath);
      if (found) return found;
    }
    return undefined;
  }
  if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      const nextPath = keyPath ? `${keyPath}.${key}` : key;
      const found = extractFirstFieldError(nested, nextPath);
      if (found) return found;
    }
  }
  return undefined;
}

export function normalizeApiError(status: number, body?: ApiErrorEnvelope): AppApiError {
  const rawCode = (body?.code ?? '').toUpperCase();
  const activeOrders = body?.active_orders_count ?? body?.active_count;

  if (status === 401) {
    return new AppApiError(
      401,
      rawCode || 'UNAUTHORIZED',
      'Your session has expired. Please sign in again.',
      body,
    );
  }

  if (status === 403) {
    if (rawCode === 'PASSWORD_SETUP_REQUIRED' || rawCode === 'PASSWORD_ROTATION_REQUIRED') {
      return new AppApiError(
        403,
        rawCode,
        'Your account requires a password setup before accessing portal controls.',
        body,
      );
    }
    if (TENANT_INACTIVE_ERROR_CODES.has(rawCode)) {
      return new AppApiError(
        403,
        rawCode,
        body?.error ??
          body?.detail ??
          'This university account is currently suspended. Contact your SkipTray administrator.',
        body,
      );
    }
    return new AppApiError(
      403,
      rawCode || 'FORBIDDEN',
      body?.error ?? body?.detail ?? 'You do not have permission to perform this action.',
      body,
    );
  }

  if (status === 409) {
    if (rawCode === 'SLUG_EXISTS') {
      return new AppApiError(
        409,
        rawCode,
        'This university slug is already registered. Choose a unique slug.',
        body,
      );
    }
    if (rawCode === 'ACTIVE_ORDERS_EXIST') {
      const countLabel =
        typeof activeOrders === 'number' ? String(activeOrders) : 'one or more';
      return new AppApiError(
        409,
        rawCode,
        `Cannot delete while ${countLabel} active order(s) are still in progress.`,
        body,
      );
    }
    if (rawCode === 'CODE_EXISTS') {
      return new AppApiError(
        409,
        rawCode,
        'A canteen with this code already exists in your university.',
        body,
      );
    }
    if (rawCode === 'EMAIL_EXISTS') {
      return new AppApiError(
        409,
        rawCode,
        'An account with this email address already exists.',
        body,
      );
    }
    if (rawCode === 'TENANT_SUSPENDED' || rawCode === 'TENANT_INACTIVE') {
      return new AppApiError(
        409,
        rawCode,
        'Target university is currently suspended. Activate the university before provisioning.',
        body,
      );
    }
    if (rawCode === 'MENU_ITEM_IN_USE') {
      return new AppApiError(
        409,
        rawCode,
        body?.error ?? 'Cannot delete this menu item because existing orders reference it. Mark it sold out instead.',
        body,
      );
    }
    if (rawCode === 'AMBIGUOUS_OTP') {
      return new AppApiError(
        409,
        rawCode,
        body?.error ??
          'Multiple ready orders match this OTP. Select the specific order from Ready at Counter or scan its QR code.',
        body,
      );
    }
    if (
      rawCode === 'ALREADY_COLLECTED' ||
      rawCode === 'ORDER_ALREADY_COLLECTED' ||
      rawCode === 'ALREADY_COMPLETED' ||
      rawCode === 'ORDER_ALREADY_COMPLETED' ||
      rawCode === 'OTP_ALREADY_USED' ||
      rawCode === 'ALREADY_USED_OTP'
    ) {
      return new AppApiError(
        409,
        rawCode,
        body?.error ?? 'This order has already been completed and handed over.',
        body,
      );
    }
    if (
      rawCode === 'PAYMENT_REQUIRED' ||
      rawCode === 'ORDER_NOT_PAID' ||
      rawCode === 'PAYMENT_NOT_CONFIRMED' ||
      rawCode === 'UNPAID_ORDER'
    ) {
      return new AppApiError(
        409,
        rawCode,
        body?.error ?? 'Payment is not confirmed as PAID. Completion is blocked.',
        body,
      );
    }
  }

  if (status === 402) {
    return new AppApiError(
      402,
      rawCode || 'PAYMENT_REQUIRED',
      body?.error ?? body?.detail ?? 'Payment is not confirmed as PAID. Completion is blocked.',
      body,
    );
  }

  if (status === 404) {
    return new AppApiError(
      404,
      rawCode || 'NOT_FOUND',
      body?.error ?? body?.detail ?? 'No matching order was found for this OTP or pickup reference.',
      body,
    );
  }

  if (status === 422) {
    if (rawCode === 'OTP_EXPIRED' || rawCode === 'EXPIRED_OTP') {
      return new AppApiError(
        422,
        rawCode,
        body?.error ?? 'This pickup OTP has expired. Ask the customer for a fresh pickup code.',
        body,
      );
    }
    if (
      rawCode === 'OTP_ALREADY_USED' ||
      rawCode === 'ALREADY_USED_OTP' ||
      rawCode === 'ALREADY_COLLECTED' ||
      rawCode === 'ORDER_ALREADY_COLLECTED' ||
      rawCode === 'ALREADY_COMPLETED'
    ) {
      return new AppApiError(
        422,
        rawCode,
        body?.error ?? 'This pickup OTP has already been used.',
        body,
      );
    }
    if (rawCode === 'INVALID_OTP') {
      const remaining =
        typeof body?.attempts_remaining === 'number'
          ? ` ${body.attempts_remaining} attempt(s) remaining.`
          : '';
      return new AppApiError(
        422,
        rawCode,
        body?.error ? `${body.error}${remaining}` : `Invalid pickup OTP or QR token.${remaining}`,
        body,
      );
    }
    return new AppApiError(
      422,
      rawCode || 'UNPROCESSABLE_ENTITY',
      body?.error ?? body?.detail ?? 'Unable to verify request.',
      body,
    );
  }

  if (status === 423) {
    return new AppApiError(
      423,
      rawCode || 'OTP_LOCKED',
      body?.error ??
      body?.detail ??
      'Pickup verification is locked after maximum failed OTP attempts.',
      body,
    );
  }

  if (status === 400) {
    if (rawCode === 'MAX_ITEMS_EXCEEDED') {
      const allowedLimit = extractMaxItemsLimit(body);
      const message = allowedLimit
        ? `Your order exceeds the maximum allowed ${allowedLimit} item${allowedLimit === 1 ? '' : 's'} per order. Please reduce your cart quantity and try again.`
        : 'Your order exceeds the maximum allowed items per order. Please reduce your cart quantity and try again.';
      return new AppApiError(400, rawCode, message, body);
    }
    const firstFieldError = extractFirstFieldError(body?.errors ?? body?.details);
    return new AppApiError(
      400,
      rawCode || 'VALIDATION_ERROR',
      firstFieldError ?? body?.error ?? body?.detail ?? 'Please check your input and try again.',
      body,
    );
  }

  if (status === 429) {
    return new AppApiError(
      429,
      rawCode || 'RATE_LIMITED',
      'Too many requests. Please wait a moment and try again.',
      body,
    );
  }

  if (status === 0) {
    return new AppApiError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the SkipTray platform API. Please try again.',
      body,
    );
  }

  return new AppApiError(
    status,
    rawCode || 'SERVER_ERROR',
    body?.error ??
      body?.detail ??
      `Server error (HTTP ${status}) returned by the SkipTray API. Please try again.`,
    body,
  );
}

export function getErrorMessage(error: unknown, fallback = 'An unexpected error occurred.'): string {
  if (error instanceof AppApiError) return error.message;
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}
