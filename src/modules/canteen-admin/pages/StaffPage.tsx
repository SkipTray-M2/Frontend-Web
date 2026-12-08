import { RefreshCw, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { listCanteenStaff } from '../../../api/canteenAdminApi';
import {
  Button,
  Card,
  CopyableField,
  DataTable,
  ErrorBanner,
  SearchInput,
  StatusPill,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { useAuth } from '../../../core/auth';
import type { CanteenStaffDto } from '../../../types/canteenAdmin';
import { AddStaffModal } from '../components/AddStaffModal';
import { MissingCanteenNotice } from '../components/MissingCanteenNotice';

export function StaffPage() {
  const { profile } = useAuth();
  const canteenId = profile?.canteen_id ?? null;

  const [staff, setStaff] = useState<CanteenStaffDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);

  const loadStaff = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const list = await listCanteenStaff(signal);
      setStaff(list);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(getErrorMessage(err, 'Failed to load canteen staff directory.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!canteenId) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    void loadStaff(controller.signal);
    return () => controller.abort();
  }, [canteenId, loadStaff]);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((member) => {
      if (canteenId && member.canteen_id && member.canteen_id !== canteenId) return false;
      if (!q) return true;
      return (
        member.name.toLowerCase().includes(q) ||
        (member.email ?? '').toLowerCase().includes(q) ||
        (member.id_number ?? '').toLowerCase().includes(q)
      );
    });
  }, [staff, canteenId, search]);

  if (!canteenId) {
    return <MissingCanteenNotice />;
  }

  const columns: TableColumn<CanteenStaffDto>[] = [
    {
      key: 'name',
      header: 'Staff Member',
      render: (member) => (
        <div>
          <p className="font-medium text-slate-900">{member.name}</p>
          {member.email && <p className="text-xs text-slate-500">{member.email}</p>}
        </div>
      ),
    },
    {
      key: 'id_number',
      header: 'Badge / ID',
      render: (member) =>
        member.id_number ? (
          <CopyableField compact value={member.id_number} monospace />
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (member) => <StatusPill label={member.role} tone="indigo" />,
    },
    {
      key: 'password_state',
      header: 'Account Status',
      render: (member) => (
        <StatusPill
          label={member.must_change_password ? 'Password Setup Pending' : 'Active'}
          tone={member.must_change_password ? 'amber' : 'emerald'}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Canteen Staff Directory
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage Web Counter operator accounts assigned to your canteen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadStaff()}
            loading={loading}
            icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => setAddOpen(true)}
            icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
          >
            Add Staff
          </Button>
        </div>
      </div>

      {error && (
        <ErrorBanner
          title="Unable to Load Staff"
          message={error}
          onRetry={() => void loadStaff()}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by staff name, email, or badge ID..."
            ariaLabel="Search canteen staff"
            className="w-full sm:max-w-xs"
          />
          <p className="text-xs text-slate-500 tabular-nums">
            {filteredStaff.length} staff member{filteredStaff.length === 1 ? '' : 's'}
          </p>
        </div>

        <DataTable
          columns={columns}
          rows={filteredStaff}
          rowKey={(member) => member.id}
          loading={loading}
          emptyVariant={search ? 'search' : 'admins'}
          emptyTitle={staff.length === 0 ? 'No staff accounts yet' : 'No matching staff members'}
          emptyDescription={
            staff.length === 0
              ? 'Provision counter staff credentials so kitchen operators can manage live orders and OTP pickups.'
              : 'Adjust your search query to find staff members.'
          }
          emptyAction={
            staff.length === 0 ? (
              <Button
                size="sm"
                onClick={() => setAddOpen(true)}
                icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
              >
                Add Staff
              </Button>
            ) : undefined
          }
        />
      </Card>

      <AddStaffModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onProvisioned={(created) => setStaff((prev) => [created, ...prev])}
      />
    </div>
  );
}
