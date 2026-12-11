import type { ApiErrorEnvelope } from '../../types/common';
import { getAuthAdapter } from '../auth/authAdapter';
import { isTenantInactiveError, normalizeApiError } from './errors';
import {
  getActiveTenantSlug,
  notifyTenantInactive,
  notifyUnauthorized,
  type ApiTransport,
  type RequestOptions,
} from './transport';

function isTenantHeaderExemptPath(path: string): boolean {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return (
    normalized === '/api/v1/platform' ||
    normalized.startsWith('/api/v1/platform/') ||
    normalized === '/api/v1/super-admin' ||
    normalized.startsWith('/api/v1/super-admin/') ||
    normalized === '/api/v1/audit' ||
    normalized.startsWith('/api/v1/audit/') ||
    normalized === '/api/v1/auth/me'
  );
}

function buildUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${baseUrl}${cleanPath}`);
  if (query) {
    Object.entries(query).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        url.searchParams.set(key, String(val));
      }
    });
  }
  return url.toString();
}

export function createHttpTransport(baseUrl: string): ApiTransport {
  return {
    async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
      const method = options.method ?? 'GET';
      const authAdapter = await getAuthAdapter();
      const session = await authAdapter.getSession();

      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }
      if (!options.omitTenantHeader && !isTenantHeaderExemptPath(path)) {
        const tenantSlug = options.tenantSlug ?? getActiveTenantSlug();
        if (tenantSlug) {
          headers['X-Tenant-Slug'] = tenantSlug;
        }
      }

      let response: Response;
      try {
        response = await fetch(buildUrl(baseUrl, path, options.query), {
          method,
          headers,
          body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
          signal: options.signal,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw err;
        }
        throw normalizeApiError(0);
      }

      if (response.status === 204) {
        return undefined as T;
      }

      let parsedBody: ApiErrorEnvelope | undefined;
      try {
        parsedBody = (await response.json()) as ApiErrorEnvelope;
      } catch {
        parsedBody = undefined;
      }

      if (!response.ok) {
        if (response.status === 401 && !options.skipUnauthorizedRedirect) {
          notifyUnauthorized();
        }
        const apiError = normalizeApiError(response.status, parsedBody);
        if (
          !options.omitTenantHeader &&
          !isTenantHeaderExemptPath(path) &&
          isTenantInactiveError(apiError)
        ) {
          notifyTenantInactive(apiError.message);
        }
        throw apiError;
      }

      return parsedBody as T;
    },
  };
}
