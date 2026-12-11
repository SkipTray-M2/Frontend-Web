import type { ApiErrorEnvelope } from '../../types/common';

export const TENANT_INACTIVE_ERROR_CODES = new Set([
  'TENANT_INACTIVE',
  'TENANT_SUSPENDED',
  'TENANT_DISABLED',
  'UNIVERSITY_SUSPENDED',
]);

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
  }

  if (status === 422) {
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
    body?.error ?? body?.detail ?? 'Unable to reach the SkipTray platform API. Please try again.',
    body,
  );
}

export function getErrorMessage(error: unknown, fallback = 'An unexpected error occurred.'): string {
  if (error instanceof AppApiError) return error.message;
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}
