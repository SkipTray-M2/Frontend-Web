import { loadEnv } from '../config/env';
import { createHttpTransport } from './httpClient';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  method?: HttpMethod;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  responseType?: 'json' | 'text';
  signal?: AbortSignal;
  tenantSlug?: string | null;
  omitTenantHeader?: boolean;
  skipUnauthorizedRedirect?: boolean;
}

export interface ApiTransport {
  request<T>(path: string, options?: RequestOptions): Promise<T>;
}

let unauthorizedHandler: (() => void) | null = null;
let tenantInactiveHandler: ((message?: string) => void) | null = null;
let activeTenantSlug: string | null = null;

export function setActiveTenantSlug(slug: string | null): void {
  activeTenantSlug = slug && slug.trim() ? slug.trim().toLowerCase() : null;
}

export function getActiveTenantSlug(): string | null {
  return activeTenantSlug;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function notifyUnauthorized(): void {
  unauthorizedHandler?.();
}

export function setTenantInactiveHandler(handler: ((message?: string) => void) | null): void {
  tenantInactiveHandler = handler;
}

export function notifyTenantInactive(message?: string): void {
  tenantInactiveHandler?.(message);
}

let cachedTransportPromise: Promise<ApiTransport> | null = null;

export async function getApiTransport(): Promise<ApiTransport> {
  if (!cachedTransportPromise) {
    const env = loadEnv();
    if (import.meta.env.DEV) {
      if (env.isMockMode) {
        cachedTransportPromise = import('./mockTransport').then((mod) =>
          mod.createMockTransport(),
        );
        return cachedTransportPromise;
      }
    }
    cachedTransportPromise = Promise.resolve(createHttpTransport(env.apiBaseUrl));
  }
  return cachedTransportPromise;
}

export async function apiRequest<T>(path: string, options?: RequestOptions): Promise<T> {
  const transport = await getApiTransport();
  return transport.request<T>(path, options);
}
