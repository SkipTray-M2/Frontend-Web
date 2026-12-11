import { RefreshCw } from 'lucide-react';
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
import { getProvisioningActionTone, getSecurityActionTone } from '../../super-admin/utils/auditBadge';
import { PaymentsLedgerSection } from '../components/PaymentsLedgerSection';

type UniAuditTab = 'provisioning' | 'strikes' | 'security' | 'payments';

const PROVISIONING_ACTIONS: ProvisioningAuditAction[] = [
  'TENANT_SETTINGS_UPDATED',
  'CANTEEN_ADMIN_PROVISIONED',
  'STAFF_PROVISIONED',
  'STRIKES_RESET',
  'PASSWORD_ROTATED',
];

const SECURITY_ACTIONS: SecurityAuditActionType[] = [
  'OTP_GENERATED',
  'VERIFICATION_SUCCESS',
  'VERIFICATION_FAILED',
  'OTP_LOCKED',
  'MANUAL_LOCKOUT_RESET',
  'COLLECTION_OVERRIDE',
];

const STRIKE_ACTIONS: StrikeAuditLogDto['action'][] = [
  'STRIKE_ADDED',
  'SUSPENSION_APPLIED',
  'STRIKES_RESET',
];

function getStrikeActionTone(action: StrikeAuditLogDto['action']): PillTone {
  switch (action) {
    case 'STRIKES_RESET':
      return 'emerald';
    case 'SUSPENSION_APPLIED':
      return 'rose';
    case 'STRIKE_ADDED':
      return 'amber';
  }
}

export function UniAuditPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: UniAuditTab =
    rawTab === 'strikes'
      ? 'strikes'
      : rawTab === 'security'
        ? 'security'
        : rawTab === 'payments'
          ? 'payments'
          : 'provisioning';
  const [paymentsRefreshKey, setPaymentsRefreshKey] = useState(0);

  const [canteens, setCanteens] = useState<CanteenDto[]>([]);
  const [provAction, setProvAction] = useState<ProvisioningAuditAction | ''>('');
  const [strikeAction, setStrikeAction] = useState<StrikeAuditLogDto['action'] | ''>('');
  const [strikeSearch, setStrikeSearch] = useState('');
  const [secCanteenId, setSecCanteenId] = useState('');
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
        // Non-blocking
      });
    return () => controller.abort();
  }, []);

  const loadLogs = useCallback(
    async (signal?: AbortSignal) => {
      if (activeTab === 'payments') {
        setLoading(false);
        setError(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        if (activeTab === 'provisioning') {
          const res = await listProvisioningAudit(
            { action: provAction || undefined, page },
            signal,
          );
          setProvData(res);
        } else if (activeTab === 'strikes') {
          const res = await listStrikeAudit(
            {
              q: strikeSearch.trim() || undefined,
              action: strikeAction || undefined,
              page,
            },
            signal,
          );
          setStrikeData(res);
        } else {
          const res = await listSecurityAudit(
            {
              canteen_id: secCanteenId || undefined,
              action_type: secActionType || undefined,
              page,
            },
            signal,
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
    [activeTab, provAction, strikeSearch, strikeAction, secCanteenId, secActionType, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadLogs(controller.signal);
    return () => controller.abort();
  }, [loadLogs]);

  const switchTab = (next: UniAuditTab) => {
    setPage(1);
    setSearchParams({ tab: next });
  };

  const provColumns: TableColumn<ProvisioningAuditLogDto>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (row) => (
        <span className="text-xs text-slate-600 tabular-nums">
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
        <div>
          <p className="text-sm font-medium text-slate-900">
            {row.actor_name ?? row.actor_id ?? 'Deleted User'}
          </p>
          {row.ip_address && (
            <p className="font-mono text-[11px] text-slate-500">{row.ip_address}</p>
          )}
        </div>
      ),
    },
    {
      key: 'target',
      header: 'Target / Canteen',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-slate-800">
            {row.target_user_name ?? row.canteen_name ?? '—'}
          </p>
          {row.target_role && <p className="text-slate-500">{row.target_role}</p>}
        </div>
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
            setMetadataTarget({ title: `${row.action} Metadata`, metadata: row.metadata })
          }
        >
          Inspect
        </Button>
      ),
    },
  ];

  const strikeColumns: TableColumn<StrikeAuditLogDto>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (row) => (
        <span className="text-xs text-slate-600 tabular-nums">
          {formatAuditTimestamp(row.created_at)}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Event',
      render: (row) => <StatusPill label={row.action} tone={getStrikeActionTone(row.action)} />,
    },
    {
      key: 'consumer',
      header: 'Consumer',
      render: (row) => (
        <div>
          <p className="text-sm font-medium text-slate-900">{row.user_name}</p>
          <p className="font-mono text-xs text-slate-500">{row.id_number}</p>
        </div>
      ),
    },
    {
      key: 'delta',
      header: 'Strike Delta',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
          {row.delta > 0 ? `+${row.delta}` : row.delta} → {row.strikes_after} total
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Reason & Actor',
      render: (row) => (
        <div>
          <p className="text-xs text-slate-700">{row.reason}</p>
          <p className="text-[11px] text-slate-500">By {row.actor_name ?? 'System'}</p>
        </div>
      ),
    },
  ];

  const secColumns: TableColumn<SecurityAuditLogDto>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      render: (row) => (
        <span className="text-xs text-slate-600 tabular-nums">
          {formatAuditTimestamp(row.created_at)}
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
      key: 'canteen',
      header: 'Canteen & Order',
      render: (row) => (
        <div>
          <p className="text-sm font-medium text-slate-900">
            {row.canteen_name ?? row.canteen_id}
          </p>
          <p className="font-mono text-xs text-slate-500">
            Order #{row.order_number ?? row.order_id.slice(0, 8)}
          </p>
        </div>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-900">{row.actor_name ?? row.actor_id}</p>
          <p className="text-xs text-slate-500 tabular-nums">
            Attempts: {row.attempt_count}
          </p>
        </div>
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
            setMetadataTarget({ title: `${row.action_type} Metadata`, metadata: row.metadata })
          }
        >
          Inspect
        </Button>
      ),
    },
  ];

  const activeTotal =
    activeTab === 'provisioning'
      ? provData?.count ?? 0
      : activeTab === 'strikes'
        ? strikeData?.count ?? 0
        : secData?.count ?? 0;

  const activePageSize =
    activeTab === 'provisioning'
      ? provData?.page_size ?? 10
      : activeTab === 'strikes'
        ? strikeData?.page_size ?? 10
        : secData?.page_size ?? 10;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            University Audit Logs
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Read-only tenant-scoped trail for provisioning, discipline strikes, and counter pickup
            security.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            if (activeTab === 'payments') {
              setPaymentsRefreshKey((k) => k + 1);
            } else {
              void loadLogs();
            }
          }}
          icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: 'provisioning', label: 'Provisioning Events' },
            { id: 'strikes', label: 'Strike Audit' },
            { id: 'security', label: 'Pickup Security' },
            { id: 'payments', label: 'Payments & Settlement' },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && activeTab !== 'payments' && (
        <ErrorBanner title="Unable to Load Logs" message={error} onRetry={() => void loadLogs()} />
      )}

      {activeTab === 'payments' ? (
        <PaymentsLedgerSection canteens={canteens} refreshKey={paymentsRefreshKey} />
      ) : (
        <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          {activeTab === 'provisioning' && (
            <SelectFilter
              id="uni-audit-prov-action"
              value={provAction}
              onChange={(val) => {
                setProvAction(val as ProvisioningAuditAction | '');
                setPage(1);
              }}
              placeholder="All Provisioning Actions"
              options={PROVISIONING_ACTIONS.map((a) => ({ value: a, label: a }))}
              className="w-64"
            />
          )}

          {activeTab === 'strikes' && (
            <div className="flex flex-wrap items-center gap-3">
              <SearchInput
                value={strikeSearch}
                onChange={(val) => {
                  setStrikeSearch(val);
                  setPage(1);
                }}
                placeholder="Search consumer name or ID..."
                className="w-64"
              />
              <SelectFilter
                id="uni-audit-strike-action"
                value={strikeAction}
                onChange={(val) => {
                  setStrikeAction(val as StrikeAuditLogDto['action'] | '');
                  setPage(1);
                }}
                placeholder="All Strike Events"
                options={STRIKE_ACTIONS.map((a) => ({ value: a, label: a }))}
                className="w-52"
              />
            </div>
          )}

          {activeTab === 'security' && (
            <div className="flex flex-wrap items-center gap-3">
              <SelectFilter
                id="uni-audit-sec-canteen"
                value={secCanteenId}
                onChange={(val) => {
                  setSecCanteenId(val);
                  setPage(1);
                }}
                placeholder="All Campus Canteens"
                options={canteens.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))}
                className="w-60"
              />
              <SelectFilter
                id="uni-audit-sec-action"
                value={secActionType}
                onChange={(val) => {
                  setSecActionType(val as SecurityAuditActionType | '');
                  setPage(1);
                }}
                placeholder="All Security Actions"
                options={SECURITY_ACTIONS.map((a) => ({ value: a, label: a }))}
                className="w-56"
              />
            </div>
          )}

          <span className="text-xs text-slate-500 tabular-nums">{activeTotal} record(s)</span>
        </div>

        {activeTab === 'provisioning' && (
          <DataTable
            columns={provColumns}
            rows={provData?.results ?? []}
            rowKey={(row) => row.id}
            loading={loading}
            emptyVariant="audit"
            emptyTitle="No provisioning logs"
          />
        )}

        {activeTab === 'strikes' && (
          <DataTable
            columns={strikeColumns}
            rows={strikeData?.results ?? []}
            rowKey={(row) => row.id}
            loading={loading}
            emptyVariant="audit"
            emptyTitle="No strike audit events"
          />
        )}

        {activeTab === 'security' && (
          <DataTable
            columns={secColumns}
            rows={secData?.results ?? []}
            rowKey={(row) => row.id}
            loading={loading}
            emptyVariant="audit"
            emptyTitle="No pickup security events"
          />
        )}

        {activeTotal > activePageSize && (
          <Pagination
            page={page}
            pageSize={activePageSize}
            totalCount={activeTotal}
            onPageChange={setPage}
          />
        )}
        </Card>
      )}

      <AuditMetadataModal
        open={Boolean(metadataTarget)}
        title={metadataTarget?.title ?? 'Metadata'}
        metadata={metadataTarget?.metadata ?? {}}
        onClose={() => setMetadataTarget(null)}
      />
    </div>
  );
}
