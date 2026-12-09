import { RefreshCw, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { listStaffAccounts } from '../../../api/accountsApi';
import {
  Button,
  Card,
  DataTable,
  ErrorBanner,
  SearchInput,
  StatusPill,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { formatAuditTimestamp } from '../../../core/utils/formatters';
import type { StaffAccountDto } from '../../../types/accounts';
import { CreateStaffModal } from '../components/CreateStaffModal';

export function StaffAccountsPage() {
  const [staffList, setStaffList] = useState<StaffAccountDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const loadStaff = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const list = await listStaffAccounts(signal);
      setStaffList(list);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(getErrorMessage(err, 'Failed to load staff accounts.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadStaff(controller.signal);
    return () => controller.abort();
  }, [loadStaff]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return staffList;
    return staffList.filter(
      (s) => s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q),
    );
  }, [staffList, search]);

  const columns: TableColumn<StaffAccountDto>[] = [
    {
      key: 'name',
      header: 'Staff Member',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => <StatusPill label={row.role} tone="indigo" />,
    },
    {
      key: 'password_status',
      header: 'Account Status',
      render: (row) => (
        <StatusPill
          label={row.must_change_password ? 'Pending Rotation' : 'Active'}
          tone={row.must_change_password ? 'amber' : 'emerald'}
        />
      ),
    },
    {
      key: 'created_at',
      header: 'Created',
      render: (row) => (
        <span className="text-xs text-slate-500 tabular-nums">
          {formatAuditTimestamp(row.created_at)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Kitchen &amp; Counter Staff Logins
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create and manage `STAFF` web logins scoped to your canteen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadStaff()}
            icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            onClick={() => setCreateOpen(true)}
            icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
          >
            Create Staff Login
          </Button>
        </div>
      </div>

      {error && (
        <ErrorBanner
          title="Unable to Load Staff Logins"
          message={error}
          onRetry={() => void loadStaff()}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search staff name or email..."
            className="w-full sm:w-80"
          />
          <span className="text-xs text-slate-500 tabular-nums">
            {filtered.length} staff account(s)
          </span>
        </div>

        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(row) => row.id}
          loading={loading}
          emptyVariant="generic"
          emptyTitle="No staff logins yet"
          emptyDescription="Create a kitchen or counter staff login for your canteen."
          emptyAction={
            <Button
              variant="primary"
              size="sm"
              onClick={() => setCreateOpen(true)}
              icon={<UserPlus className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Create Staff Login
            </Button>
          }
        />
      </Card>

      <CreateStaffModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) =>
          setStaffList((prev) => [
            {
              id: created.id,
              name: created.name,
              email: created.email,
              role: 'STAFF',
              canteen_id: created.canteen_id,
              must_change_password: created.must_change_password,
              created_at: created.created_at,
            },
            ...prev,
          ])
        }
      />
    </div>
  );
}
