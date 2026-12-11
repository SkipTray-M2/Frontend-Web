import type { ApiErrorEnvelope } from '../../types/common';
import { getAuthAdapter } from '../auth/authAdapter';
import { isMockModeEnabled } from '../config/env';
import { getSupabaseClient } from '../supabase/client';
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
    normalized === '/api/v1/auth/me' ||
    normalized === '/api/v1/accounts/me' ||
    normalized === '/api/v1/accounts/me/' ||
    normalized === '/api/v1/auth/refresh' ||
    normalized === '/api/v1/auth/refresh/'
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

      const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
      const headers: Record<string, string> = {
        Accept: options.responseType === 'text' ? 'text/csv, text/plain, */*' : 'application/json',
      };
      if (options.body !== undefined && !isFormData) {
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

      const executeFetch = (accessToken?: string) => {
        const reqHeaders: Record<string, string> = { ...headers };
        if (accessToken) {
          reqHeaders['Authorization'] = `Bearer ${accessToken}`;
        }
        return fetch(buildUrl(baseUrl, path, options.query), {
          method,
          headers: reqHeaders,
          body:
            options.body === undefined
              ? undefined
              : isFormData
                ? (options.body as FormData)
                : JSON.stringify(options.body),
          signal: options.signal,
        });
      };

      let response: Response;
      try {
        response = await executeFetch(session?.access_token);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw err;
        }
        throw normalizeApiError(0);
      }

      if (response.status === 401 && !isMockModeEnabled()) {
        try {
          const supabase = getSupabaseClient();
          const { data: refreshData, error: refreshError } =
            await supabase.auth.refreshSession();
          const refreshedToken = refreshData.session?.access_token;
          if (!refreshError && refreshedToken) {
            response = await executeFetch(refreshedToken);
          }
        } catch {
          // Ignore refresh errors and fall through to standard 401 handling
        }
      }

      if (response.status === 204) {
        return undefined as T;
      }

      if (options.responseType === 'text' && response.ok) {
        return (await response.text()) as T;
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
