import { RefreshCw, RotateCcw, ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { listConsumerStrikes } from '../../../api/accountsApi';
import {
  Button,
  Card,
  DataTable,
  ErrorBanner,
  Pagination,
  SearchInput,
  StatusPill,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { formatAuditTimestamp } from '../../../core/utils/formatters';
import type { ConsumerStrikeDto } from '../../../types/accounts';
import type { PaginatedResponse } from '../../../types/common';
import { ResetStrikesModal } from '../components/ResetStrikesModal';

function formatRemainingCountdown(suspendedUntil: string | null, nowMs: number): {
  active: boolean;
  label: string;
} {
  if (!suspendedUntil) return { active: false, label: 'No active suspension' };
  const targetMs = new Date(suspendedUntil).getTime();
  if (Number.isNaN(targetMs)) return { active: false, label: suspendedUntil };
  const diffSec = Math.floor((targetMs - nowMs) / 1000);
  if (diffSec <= 0) {
    return { active: false, label: 'Suspension expired' };
  }
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  parts.push(`${String(hours).padStart(2, '0')}h`);
  parts.push(`${String(mins).padStart(2, '0')}m`);
  parts.push(`${String(secs).padStart(2, '0')}s`);
  return { active: true, label: parts.join(' ') };
}

export function StrikesPage() {
  const [q, setQ] = useState('');
  const [suspendedOnly, setSuspendedOnly] = useState(true);
  const [page, setPage] = useState(1);

  const [data, setData] = useState<PaginatedResponse<ConsumerStrikeDto> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<ConsumerStrikeDto | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const loadStrikes = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await listConsumerStrikes(
          {
            q: q.trim() || undefined,
            suspended_only: suspendedOnly,
            page,
          },
          signal,
        );
        setData(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(getErrorMessage(err, 'Failed to load consumer strikes.'));
      } finally {
        setLoading(false);
      }
    },
    [q, suspendedOnly, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadStrikes(controller.signal);
    return () => controller.abort();
  }, [loadStrikes]);

  const handleResetSuccess = (updated: ConsumerStrikeDto) => {
    setData((prev) => {
      if (!prev) return prev;
      const nextResults = suspendedOnly
        ? prev.results.filter((row) => row.user_id !== updated.user_id)
        : prev.results.map((row) => (row.user_id === updated.user_id ? updated : row));
      return {
        ...prev,
        results: nextResults,
        count: suspendedOnly ? Math.max(0, prev.count - 1) : prev.count,
      };
    });
  };

  const columns: TableColumn<ConsumerStrikeDto>[] = [
    {
      key: 'consumer',
      header: 'Consumer',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'id_number',
      header: 'Campus ID',
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-medium text-slate-800">{row.id_number}</span>
          <StatusPill label={row.role} tone="slate" />
        </div>
      ),
    },
    {
      key: 'strikes',
      header: 'Strikes',
      render: (row) => (
        <StatusPill
          label={`${row.strike_count} strike${row.strike_count === 1 ? '' : 's'}`}
          tone={row.strike_count >= 3 ? 'rose' : row.strike_count > 0 ? 'amber' : 'emerald'}
        />
      ),
    },
    {
      key: 'suspended_until',
      header: 'Suspension Countdown',
      render: (row) => {
        const countdown = formatRemainingCountdown(row.suspended_until, nowMs);
        return (
          <div>
            <StatusPill
              label={countdown.active ? `Suspended · ${countdown.label}` : countdown.label}
              tone={countdown.active ? 'rose' : 'slate'}
            />
            {row.last_strike_at && (
              <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                Last strike: {formatAuditTimestamp(row.last_strike_at)}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: 'reason',
      header: 'Latest Violation',
      render: (row) => (
        <span className="text-xs text-slate-600">{row.last_strike_reason || 'No-show pickup'}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          disabled={row.strike_count === 0 && !row.suspended_until}
          onClick={() => setResetTarget(row)}
          icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Reset Strikes
        </Button>
      ),
    },
  ];

  const rows = data?.results ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Strikes &amp; Discipline
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review consumers with active no-show strikes or suspensions and lift bans with a
            mandatory audit reason.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => void loadStrikes()}
          icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Refresh
        </Button>
      </div>

      {error && (
        <ErrorBanner
          title="Unable to Load Strikes"
          message={error}
          onRetry={() => void loadStrikes()}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              value={q}
              onChange={(next) => {
                setQ(next);
                setPage(1);
              }}
              placeholder="Search name, ID number, or email..."
              className="w-full sm:w-72"
            />
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={suspendedOnly}
                onChange={(e) => {
                  setSuspendedOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-3.5 w-3.5 rounded border-slate-300 accent-[var(--color-primary)]"
              />
              <ShieldAlert className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
              Suspended only
            </label>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {data?.count ?? 0} consumer(s)
          </span>
        </div>

        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.user_id}
          loading={loading}
          emptyVariant="generic"
          emptyTitle={suspendedOnly ? 'No active suspensions' : 'No strike records found'}
          emptyDescription={
            suspendedOnly
              ? 'No consumers are currently suspended. Uncheck "Suspended only" to inspect all strike history.'
              : 'Try adjusting your search query.'
          }
        />

        {data && data.count > (data.page_size ?? 10) && (
          <Pagination
            page={page}
            pageSize={data.page_size ?? 10}
            totalCount={data.count}
            onPageChange={setPage}
          />
        )}
      </Card>

      <ResetStrikesModal
        consumer={resetTarget}
        onClose={() => setResetTarget(null)}
        onReset={handleResetSuccess}
      />
    </div>
  );
}
