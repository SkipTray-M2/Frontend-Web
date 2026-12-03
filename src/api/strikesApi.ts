import { apiRequest } from '../core/api';
import { resolveTenantSlug } from '../core/tenant/tenantResolution';
import type { PaginatedResponse } from '../types/common';
import type {
  ConsumerStrikeDto,
  ListStrikesQuery,
  ResetStrikesRequest,
  ResetStrikesResponse,
} from '../types/strikes';

interface RawStrikeRecord extends Omit<ConsumerStrikeDto, 'user_id'> {
  user_id?: string;
  id?: string;
}

function normalizeStrike(raw: RawStrikeRecord): ConsumerStrikeDto {
  return {
    user_id: raw.user_id ?? raw.id ?? '',
    name: raw.name,
    email: raw.email ?? null,
    id_number: raw.id_number,
    role: raw.role,
    strike_count: raw.strike_count,
    suspended_until: raw.suspended_until,
    last_strike_at: raw.last_strike_at ?? null,
  };
}

export async function listConsumerStrikes(
  query: ListStrikesQuery = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<ConsumerStrikeDto>> {
  const response = await apiRequest<
    PaginatedResponse<RawStrikeRecord> | RawStrikeRecord[]
  >('/api/v1/accounts/strikes', {
    query: {
      q: query.q,
      suspended_only: query.suspended_only,
      page: query.page,
    },
    tenantSlug: resolveTenantSlug(),
    signal,
  });

  if (Array.isArray(response)) {
    const normalized = response.map(normalizeStrike);
    return {
      count: normalized.length,
      next: null,
      previous: null,
      page: 1,
      page_size: normalized.length || 20,
      results: normalized,
    };
  }

  return {
    ...response,
    results: response.results.map(normalizeStrike),
  };
}

export function resetConsumerStrikes(
  userId: string,
  payload: ResetStrikesRequest,
): Promise<ResetStrikesResponse> {
  return apiRequest<ResetStrikesResponse>(`/api/v1/accounts/${userId}/reset-strikes`, {
    method: 'POST',
    body: payload,
    tenantSlug: resolveTenantSlug(),
  });
}
