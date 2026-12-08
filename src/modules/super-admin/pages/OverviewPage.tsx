import { ArrowRight, Building2, CheckCircle2, PauseCircle, Store } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPlatformMetrics } from '../../../api/platformApi';
import {
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ErrorBanner,
  KpiCard,
  StatusPill,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { formatAuditTimestamp } from '../../../core/utils/formatters';
import type { PlatformMetricsDto } from '../../../types/platform';
import { getProvisioningActionTone } from '../utils/auditBadge';

export function OverviewPage() {
  const [metrics, setMetrics] = useState<PlatformMetricsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMetrics = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getPlatformMetrics(signal);
      if (!signal?.aborted) setMetrics(data);
    } catch (err) {
      if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
      setError(getErrorMessage(err, 'Failed to load platform metrics.'));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadMetrics(controller.signal);
    return () => controller.abort();
  }, [loadMetrics]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Platform Overview</h1>
        <p className="mt-1 text-sm text-slate-500">
          Multi-tenant health and recent provisioning activity across all universities.
        </p>
      </div>

      {error && (
        <ErrorBanner
          title="Unable to Load Platform Metrics"
          message={error}
          onRetry={() => void loadMetrics()}
        />
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total Tenants"
          value={metrics?.total_tenants ?? 0}
          loading={loading}
          tone="slate"
          icon={<Building2 className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="Active Tenants"
          value={metrics?.active_tenants ?? 0}
          loading={loading}
          tone="emerald"
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="Suspended Tenants"
          value={metrics?.suspended_tenants ?? 0}
          loading={loading}
          tone="rose"
          icon={<PauseCircle className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="Total Canteens"
          value={metrics?.total_canteens ?? 0}
          loading={loading}
          tone="indigo"
          icon={<Store className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <Card>
        <CardHeader className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Provisioning Events</h2>
            <p className="text-xs text-slate-500">
              Latest cross-tenant governance and account provisioning records.
            </p>
          </div>
          <Link
            to="/super-admin/audit"
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            View all audit logs
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </CardHeader>
        <CardBody className="p-0">
          {loading ? (
            <div className="divide-y divide-slate-200">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="skeleton-sweep h-4 w-48 rounded" />
                  <div className="skeleton-sweep h-4 w-32 rounded" />
                </div>
              ))}
            </div>
          ) : !metrics || metrics.recent_provisioning_events.length === 0 ? (
            <EmptyState
              variant="audit"
              title="No recent provisioning events"
              description="Tenant creation, status toggles, and admin provisioning events will appear here."
            />
          ) : (
            <ul className="divide-y divide-slate-200">
              {metrics.recent_provisioning_events.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <StatusPill
                      label={event.action}
                      tone={getProvisioningActionTone(event.action)}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {event.tenant_name ?? event.tenant_id}
                        {event.target_user_name ? ` — ${event.target_user_name}` : ''}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        Actor: {event.actor_name ?? event.actor_id ?? 'Deleted User'}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {formatAuditTimestamp(event.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
