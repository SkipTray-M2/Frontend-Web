import type { ApiErrorEnvelope } from '../../types/common';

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
    if (rawCode === 'PASSWORD_ROTATION_REQUIRED') {
      return new AppApiError(
        403,
        rawCode,
        'Your account requires a password update before accessing portal controls.',
        body,
      );
    }
    if (rawCode === 'TENANT_SUSPENDED' || rawCode === 'TENANT_INACTIVE') {
      return new AppApiError(
        403,
        rawCode,
        'Target university is currently suspended. Activate the university before continuing.',
        body,
      );
    }
    return new AppApiError(
      403,
      rawCode || 'FORBIDDEN',
      'Access is restricted to authorized portal operators.',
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
    if (rawCode === 'CODE_EXISTS') {
      return new AppApiError(
        409,
        rawCode,
        'A canteen with this code already exists in your university.',
        body,
      );
    }
    if (rawCode === 'ACTIVE_ORDERS_EXIST') {
      const countLabel =
        typeof activeOrders === 'number' ? String(activeOrders) : 'one or more';
      return new AppApiError(
        409,
        rawCode,
        `Cannot complete deletion while ${countLabel} active order(s) are still in progress.`,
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
        'Target university is currently suspended. Activate the university before provisioning a University Admin.',
        body,
      );
    }
  }

  if (status === 400) {
    const firstFieldError = body?.errors
      ? Object.values(body.errors)
          .flat()
          .find((msg) => typeof msg === 'string' && msg.trim().length > 0)
      : undefined;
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
