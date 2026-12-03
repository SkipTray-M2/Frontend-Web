import { apiRequest } from '../core/api';
import type { PlatformMetricsDto } from '../types/platform';

export function getPlatformMetrics(signal?: AbortSignal): Promise<PlatformMetricsDto> {
  return apiRequest<PlatformMetricsDto>('/api/v1/platform/metrics', {
    omitTenantHeader: true,
    signal,
  });
}
