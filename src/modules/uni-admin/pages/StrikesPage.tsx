import { RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { listConsumerStrikes } from '../../../api/strikesApi';
import {
  Button,
  Card,
  DataTable,
  ErrorBanner,
  Pagination,
  SearchInput,
  SelectFilter,
  StatusPill,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { formatAuditTimestamp } from '../../../core/utils/formatters';
import type { PaginatedResponse } from '../../../types/common';
import type { ConsumerStrikeDto } from '../../../types/strikes';
import { ResetStrikesModal } from '../components/ResetStrikesModal';
import { StrikeCountdown } from '../components/StrikeCountdown';

export function StrikesPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [suspendedOnly, setSuspendedOnly] = useState('true');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<PaginatedResponse<ConsumerStrikeDto> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [resetTarget, setResetTarget] = useState<ConsumerStrikeDto | null>(null);

  const fetchStrikes = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await listConsumerStrikes(
          {
            q: searchQuery.trim() || undefined,
            suspended_only: suspendedOnly === 'true',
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
    [searchQuery, suspendedOnly, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchStrikes(controller.signal);
    return () => controller.abort();
  }, [fetchStrikes]);

  const columns: TableColumn<ConsumerStrikeDto>[] = [
    {
      key: 'consumer',
      header: 'Consumer',
      render: (row) => (
        <div>
          <div className="font-medium text-slate-900">{row.name}</div>
          {row.email && <div className="text-xs text-slate-500">{row.email}</div>}
        </div>
      ),
    },
    {
      key: 'id_number',
      header: 'University ID',
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-medium text-slate-900">{row.id_number}</span>
          {row.role && <StatusPill label={row.role} tone="slate" />}
        </div>
      ),
    },
    {
      key: 'strike_count',
      header: 'Strikes',
      align: 'right',
      render: (row) => (
        <StatusPill
          label={`${row.strike_count} ${row.strike_count === 1 ? 'strike' : 'strikes'}`}
          tone={row.strike_count >= 3 ? 'rose' : row.strike_count > 0 ? 'amber' : 'slate'}
        />
      ),
    },
    {
      key: 'suspended_until',
      header: 'Suspension Countdown',
      render: (row) => <StrikeCountdown suspendedUntil={row.suspended_until} />,
    },
    {
      key: 'last_strike',
      header: 'Last Strike',
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-slate-500">
          {row.last_strike_at ? formatAuditTimestamp(row.last_strike_at) : '—'}
        </span>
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
          icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
          onClick={() => setResetTarget(row)}
        >
          Reset Strikes
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Strikes &amp; Discipline
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Monitor consumer no-show strikes, live suspension countdowns, and grant audited resets.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[260px] flex-1">
          <SearchInput
            value={searchQuery}
            onChange={(val) => {
              setSearchQuery(val);
              setPage(1);
            }}
            placeholder="Search by consumer name, ID number, or email..."
            aria-label="Search consumer strikes"
          />
        </div>
        <div className="w-56">
          <SelectFilter
            id="strikes-filter-select"
            label="Filter Status"
            value={suspendedOnly}
            onChange={(val) => {
              setSuspendedOnly(val);
              setPage(1);
            }}
            options={[
              { value: 'true', label: 'Suspended Only' },
              { value: 'false', label: 'All With Strikes' },
            ]}
          />
        </div>
      </div>

      {error && (
        <ErrorBanner
          title="Unable to load strike records"
          message={error}
          onRetry={() => void fetchStrikes()}
        />
      )}

      <Card>
        <DataTable
          columns={columns}
          rows={data?.results ?? []}
          rowKey={(row) => row.user_id}
          loading={loading}
          emptyTitle="No matching strike records"
          emptyDescription={
            suspendedOnly === 'true'
              ? 'No consumers are currently suspended in your university.'
              : 'No consumers match your current search criteria.'
          }
        />
        {data && (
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
        onResetComplete={() => void fetchStrikes()}
      />
    </div>
  );
}
