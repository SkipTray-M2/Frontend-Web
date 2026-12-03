import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  listProvisioningAudit,
  listSecurityAudit,
  listStrikeAudit,
} from '../../../api/auditApi';
import { listCanteens } from '../../../api/canteensApi';
import {
  Button,
  Card,
  DataTable,
  ErrorBanner,
  Pagination,
  SearchInput,
  SelectFilter,
  StatusPill,
  type PillTone,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { resolveTenantSlug } from '../../../core/tenant/tenantResolution';
import { formatAuditTimestamp } from '../../../core/utils/formatters';
import type {
  ProvisioningAuditLogDto,
  SecurityAuditLogDto,
  StrikeAuditLogDto,
} from '../../../types/audit';
import type { CanteenDto } from '../../../types/canteens';
import type { PaginatedResponse } from '../../../types/common';
import type { ProvisioningAuditAction, SecurityAuditActionType } from '../../../types/enums';
import { AuditMetadataModal } from '../../super-admin/components/AuditMetadataModal';
import {
  getProvisioningActionTone,
  getSecurityActionTone,
} from '../../super-admin/utils/auditBadge';

const PROVISIONING_ACTIONS: ProvisioningAuditAction[] = [
  'TENANT_SETTINGS_UPDATED',
  'CANTEEN_ADMIN_PROVISIONED',
  'STAFF_PROVISIONED',
  'STRIKES_RESET',
  'PASSWORD_ROTATED',
  'UNI_ADMIN_PROVISIONED',
];

const SECURITY_ACTIONS: SecurityAuditActionType[] = [
  'OTP_GENERATED',
  'VERIFICATION_SUCCESS',
  'VERIFICATION_FAILED',
  'OTP_LOCKED',
  'MANUAL_LOCKOUT_RESET',
  'COLLECTION_OVERRIDE',
];

type AuditTab = 'provisioning' | 'strikes' | 'security';

function getStrikeActionTone(action: string): PillTone {
  switch (action.toUpperCase()) {
    case 'STRIKES_RESET':
    case 'STRIKE_RESET':
    case 'SUSPENSION_LIFTED':
      return 'emerald';
    case 'SUSPENSION_APPLIED':
      return 'rose';
    case 'STRIKE_ADDED':
      return 'amber';
    default:
      return 'slate';
  }
}

export function AuditPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab: AuditTab =
    tabParam === 'strikes' || tabParam === 'security' ? tabParam : 'provisioning';

  const [canteens, setCanteens] = useState<CanteenDto[]>([]);
  const [provAction, setProvAction] = useState<ProvisioningAuditAction | ''>('');
  const [strikeSearch, setStrikeSearch] = useState('');
  const [canteenId, setCanteenId] = useState('');
  const [secActionType, setSecActionType] = useState<SecurityAuditActionType | ''>('');
  const [page, setPage] = useState(1);

  const [provData, setProvData] = useState<PaginatedResponse<ProvisioningAuditLogDto> | null>(null);
  const [strikeData, setStrikeData] = useState<PaginatedResponse<StrikeAuditLogDto> | null>(null);
  const [secData, setSecData] = useState<PaginatedResponse<SecurityAuditLogDto> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [metadataTarget, setMetadataTarget] = useState<{
    title: string;
    metadata: Record<string, unknown>;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    listCanteens(controller.signal)
      .then(setCanteens)
      .catch(() => {
        // Non-blocking: audit logs remain queryable without canteen dropdown options.
      });
    return () => controller.abort();
  }, []);

  const loadAudit = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      const tenantSlug = resolveTenantSlug();

      try {
        if (activeTab === 'provisioning') {
          const res = await listProvisioningAudit(
            { action: provAction || undefined, page },
            signal,
            tenantSlug,
          );
          setProvData(res);
        } else if (activeTab === 'strikes') {
          const res = await listStrikeAudit(
            { q: strikeSearch.trim() || undefined, page },
            signal,
            tenantSlug,
          );
          setStrikeData(res);
        } else {
          const res = await listSecurityAudit(
            {
              canteen_id: canteenId || undefined,
              action_type: secActionType || undefined,
              page,
            },
            signal,
            tenantSlug,
          );
          setSecData(res);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(getErrorMessage(err, 'Failed to load university audit logs.'));
      } finally {
        setLoading(false);
      }
    },
    [activeTab, provAction, strikeSearch, canteenId, secActionType, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAudit(controller.signal);
    return () => controller.abort();
  }, [loadAudit]);

  const switchTab = (tab: AuditTab) => {
    setPage(1);
    setError(null);
    setSearchParams({ tab });
  };

  const provColumns: TableColumn<ProvisioningAuditLogDto>[] = [
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-slate-600">
          {formatAuditTimestamp(row.created_at)}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => (
        <StatusPill label={row.action} tone={getProvisioningActionTone(row.action)} />
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => (
        <span className="text-xs font-medium text-slate-800">{row.actor_name ?? row.actor_id}</span>
      ),
    },
    {
      key: 'target',
      header: 'Target',
      render: (row) => (
        <div className="text-xs text-slate-700">
          <div>{row.target_user_name ?? row.canteen_name ?? row.target_user_id ?? '—'}</div>
          {row.target_role && (
            <div className="font-mono text-[11px] text-slate-500">{row.target_role}</div>
          )}
        </div>
      ),
    },
    {
      key: 'ip',
      header: 'IP Address',
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-slate-500">
          {row.ip_address ?? '—'}
        </span>
      ),
    },
    {
      key: 'metadata',
      header: 'Metadata',
      align: 'right',
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            setMetadataTarget({
              title: `${row.action} Metadata`,
              metadata: row.metadata ?? {},
            })
          }
        >
          Inspect
        </Button>
      ),
    },
  ];

  const strikeColumns: TableColumn<StrikeAuditLogDto>[] = [
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-slate-600">
          {formatAuditTimestamp(row.created_at)}
        </span>
      ),
    },
    {
      key: 'consumer',
      header: 'Consumer',
      render: (row) => (
        <div>
          <div className="text-xs font-medium text-slate-900">{row.user_name ?? row.user_id}</div>
          {row.id_number && (
            <div className="font-mono text-[11px] text-slate-500">{row.id_number}</div>
          )}
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => (
        <StatusPill label={row.action} tone={getStrikeActionTone(row.action)} />
      ),
    },
    {
      key: 'delta',
      header: 'Strike Delta',
      render: (row) =>
        typeof row.strike_count_before === 'number' && typeof row.strike_count_after === 'number' ? (
          <span className="font-mono text-xs tabular-nums text-slate-700">
            {row.strike_count_before} → {row.strike_count_after}
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (row) => (
        <span className="line-clamp-2 max-w-xs text-xs text-slate-700">
          {row.reason ?? '—'}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Recorded By',
      render: (row) => (
        <span className="text-xs text-slate-600">{row.actor_name ?? row.actor_id ?? 'System'}</span>
      ),
    },
    {
      key: 'metadata',
      header: 'Metadata',
      align: 'right',
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            setMetadataTarget({
              title: `${row.action} Metadata`,
              metadata: row.metadata ?? {},
            })
          }
        >
          Inspect
        </Button>
      ),
    },
  ];

  const secColumns: TableColumn<SecurityAuditLogDto>[] = [
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-slate-600">
          {formatAuditTimestamp(row.created_at)}
        </span>
      ),
    },
    {
      key: 'canteen',
      header: 'Canteen',
      render: (row) => (
        <span className="text-xs font-medium text-slate-900">
          {row.canteen_name ?? row.canteen_id}
        </span>
      ),
    },
    {
      key: 'order',
      header: 'Order',
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-slate-800">
          {row.order_number ? `#${row.order_number}` : row.order_id}
        </span>
      ),
    },
    {
      key: 'action_type',
      header: 'Security Event',
      render: (row) => (
        <StatusPill label={row.action_type} tone={getSecurityActionTone(row.action_type)} />
      ),
    },
    {
      key: 'attempt_count',
      header: 'Attempts',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-slate-700">{row.attempt_count}</span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => (
        <span className="text-xs text-slate-700">{row.actor_name ?? row.actor_id}</span>
      ),
    },
    {
      key: 'metadata',
      header: 'Metadata',
      align: 'right',
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            setMetadataTarget({
              title: `${row.action_type} Metadata`,
              metadata: row.metadata ?? {},
            })
          }
        >
          Inspect
        </Button>
      ),
    },
  ];

  const currentPagination =
    activeTab === 'provisioning'
      ? provData
      : activeTab === 'strikes'
        ? strikeData
        : secData;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          University Audit Logs
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Read-only governance trail strictly scoped to your university tenant.
        </p>
      </div>

      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
        {(
          [
            { key: 'provisioning', label: 'Provisioning' },
            { key: 'strikes', label: 'Strikes' },
            { key: 'security', label: 'Pickup Security' },
          ] as const
        ).map((tab) => {
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => switchTab(tab.key)}
              className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                selected
                  ? 'bg-[var(--tenant-primary,#4f46e5)] text-[var(--tenant-primary-fg,#ffffff)]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'provisioning' && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-64">
            <SelectFilter
              id="uni-audit-prov-action"
              label="Action"
              value={provAction}
              onChange={(val) => {
                setProvAction(val as ProvisioningAuditAction | '');
                setPage(1);
              }}
              placeholder="All provisioning actions"
              options={PROVISIONING_ACTIONS.map((a) => ({ value: a, label: a }))}
            />
          </div>
        </div>
      )}

      {activeTab === 'strikes' && (
        <div className="max-w-md">
          <SearchInput
            value={strikeSearch}
            onChange={(val) => {
              setStrikeSearch(val);
              setPage(1);
            }}
            placeholder="Filter strike logs by consumer, ID, or reason..."
            aria-label="Filter strike audit logs"
          />
        </div>
      )}

      {activeTab === 'security' && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-64">
            <SelectFilter
              id="uni-audit-sec-canteen"
              label="Canteen"
              value={canteenId}
              onChange={(val) => {
                setCanteenId(val);
                setPage(1);
              }}
              placeholder="All campus canteens"
              options={canteens.map((c) => ({
                value: c.id,
                label: `${c.name} (${c.code})`,
              }))}
            />
          </div>
          <div className="w-64">
            <SelectFilter
              id="uni-audit-sec-action"
              label="Action Type"
              value={secActionType}
              onChange={(val) => {
                setSecActionType(val as SecurityAuditActionType | '');
                setPage(1);
              }}
              placeholder="All security events"
              options={SECURITY_ACTIONS.map((a) => ({ value: a, label: a }))}
            />
          </div>
        </div>
      )}

      {error && (
        <ErrorBanner
          title="Unable to load audit logs"
          message={error}
          onRetry={() => void loadAudit()}
        />
      )}

      <Card>
        {activeTab === 'provisioning' && (
          <DataTable
            columns={provColumns}
            rows={provData?.results ?? []}
            rowKey={(row) => row.id}
            loading={loading}
            emptyTitle="No provisioning audit records"
            emptyDescription="Provisioning, branding, and password rotation events appear here."
          />
        )}

        {activeTab === 'strikes' && (
          <DataTable
            columns={strikeColumns}
            rows={strikeData?.results ?? []}
            rowKey={(row) => row.id}
            loading={loading}
            emptyTitle="No strike audit records"
            emptyDescription="No-show strike awards, suspensions, and admin resets appear here."
          />
        )}

        {activeTab === 'security' && (
          <DataTable
            columns={secColumns}
            rows={secData?.results ?? []}
            rowKey={(row) => row.id}
            loading={loading}
            emptyTitle="No pickup security records"
            emptyDescription="OTP generation, failures, lockouts, and collection overrides appear here."
          />
        )}

        {currentPagination && (
          <Pagination
            page={page}
            pageSize={currentPagination.page_size ?? 10}
            totalCount={currentPagination.count}
            onPageChange={setPage}
          />
        )}
      </Card>

      <AuditMetadataModal
        open={Boolean(metadataTarget)}
        title={metadataTarget?.title ?? 'Metadata'}
        metadata={metadataTarget?.metadata ?? {}}
        onClose={() => setMetadataTarget(null)}
      />
    </div>
  );
}
