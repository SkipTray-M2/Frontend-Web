import { Download, RefreshCw, Upload, UserPlus, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { listCanteens } from '../../../api/canteensApi';
import {
  downloadUsersCsvTemplate,
  listCampusUsers,
  triggerCsvTextDownload,
} from '../../../api/uniAdminUsersApi';
import {
  Button,
  Card,
  DataTable,
  ErrorBanner,
  KpiCard,
  Pagination,
  SearchInput,
  SelectFilter,
  StatusPill,
  useToast,
  type PillTone,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { useTenant } from '../../../core/tenant';
import { formatAuditTimestamp, formatGuestExpiry } from '../../../core/utils/formatters';
import type { CampusUserDto, CampusUserRole } from '../../../types/accounts';
import type { CanteenDto } from '../../../types/canteens';
import type { PaginatedResponse } from '../../../types/common';
import { BulkUploadUsersModal } from '../components/BulkUploadUsersModal';
import { CreateUserModal } from '../components/CreateUserModal';

const ROLE_OPTIONS: { value: CampusUserRole; label: string }[] = [
  { value: 'STUDENT', label: 'STUDENT' },
  { value: 'TEACHER', label: 'TEACHER' },
  { value: 'GUEST', label: 'GUEST' },
  { value: 'STAFF', label: 'STAFF' },
  { value: 'CANTEEN_ADMIN', label: 'CANTEEN_ADMIN' },
];

function getRoleTone(role: string): PillTone {
  switch (role) {
    case 'CANTEEN_ADMIN':
      return 'amber';
    case 'STAFF':
      return 'indigo';
    case 'TEACHER':
      return 'emerald';
    case 'GUEST':
      return 'indigo';
    default:
      return 'slate';
  }
}

export function UsersPage() {
  const { pushToast } = useToast();
  const { settings } = useTenant();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<CampusUserRole | ''>('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<PaginatedResponse<CampusUserDto> | null>(null);
  const [canteens, setCanteens] = useState<CanteenDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);

  const loadUsers = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await listCampusUsers(
          {
            q: search.trim() || undefined,
            role: roleFilter || undefined,
            page,
          },
          signal,
        );
        setData(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(getErrorMessage(err, 'Failed to load campus users.'));
      } finally {
        setLoading(false);
      }
    },
    [search, roleFilter, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadUsers(controller.signal);
    return () => controller.abort();
  }, [loadUsers]);

  useEffect(() => {
    const controller = new AbortController();
    listCanteens(controller.signal)
      .then(setCanteens)
      .catch(() => {
        // Non-blocking: canteen select remains optional if load fails.
      });
    return () => controller.abort();
  }, []);

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const csvText = await downloadUsersCsvTemplate();
      triggerCsvTextDownload('users_onboarding_template.csv', csvText);
      pushToast('Downloaded CSV template.', 'success');
    } catch (err) {
      pushToast(getErrorMessage(err, 'Failed to download CSV template.'), 'error');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const canteenMap = new Map(canteens.map((c) => [c.id, `${c.name} (${c.code})`]));

  const columns: TableColumn<CampusUserDto>[] = [
    {
      key: 'user',
      header: 'User',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.full_name}</p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => <StatusPill label={row.role} tone={getRoleTone(row.role)} />,
    },
    {
      key: 'canteen',
      header: 'Assigned Canteen',
      render: (row) => {
        if (!row.canteen_id) return <span className="text-xs text-slate-400">—</span>;
        return (
          <span className="text-xs font-medium text-slate-700">
            {row.canteen_name ?? canteenMap.get(row.canteen_id) ?? row.canteen_id}
          </span>
        );
      },
    },
    {
      key: 'password_status',
      header: 'Onboarding',
      render: (row) => (
        <StatusPill
          label={row.must_change_password ? 'Pending Setup' : 'Active'}
          tone={row.must_change_password ? 'amber' : 'emerald'}
        />
      ),
    },
    {
      key: 'expiration',
      header: 'Expiration',
      render: (row) => {
        if (row.role !== 'GUEST') {
          return <span className="text-xs text-slate-400">—</span>;
        }
        if (!row.guest_expires_at) {
          return <span className="text-xs text-slate-500">N/A</span>;
        }
        const parsed = new Date(row.guest_expires_at);
        const isExpired =
          row.is_expired === true ||
          (!Number.isNaN(parsed.getTime()) && parsed.getTime() <= Date.now());
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-700 tabular-nums">
              {formatGuestExpiry(row.guest_expires_at, settings.timezone)}
            </span>
            {isExpired && <StatusPill label="EXPIRED" tone="rose" />}
          </div>
        );
      },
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
            Campus Users &amp; Onboarding
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Onboard students, teachers, guests, staff, and canteen admins individually or via CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadUsers()}
            icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Refresh
          </Button>
          <Button
            variant="secondary"
            loading={downloadingTemplate}
            onClick={() => void handleDownloadTemplate()}
            icon={<Download className="h-4 w-4" aria-hidden="true" />}
          >
            Download CSV Template
          </Button>
          <Button
            variant="secondary"
            onClick={() => setBulkOpen(true)}
            icon={<Upload className="h-4 w-4" aria-hidden="true" />}
          >
            Bulk Upload CSV
          </Button>
          <Button
            variant="primary"
            onClick={() => setCreateOpen(true)}
            icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
          >
            Add User
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          label="Total Campus Users"
          value={loading ? '—' : (data?.count ?? 0)}
          icon={<Users className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      {error && (
        <ErrorBanner
          title="Unable to Load Campus Users"
          message={error}
          onRetry={() => void loadUsers()}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <SearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search by full name or email..."
            className="w-full sm:w-80"
          />
          <div className="w-56">
            <SelectFilter
              id="uni-users-role-filter"
              label="Role"
              value={roleFilter}
              onChange={(val) => {
                setRoleFilter(val as CampusUserRole | '');
                setPage(1);
              }}
              placeholder="All roles"
              options={ROLE_OPTIONS}
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={data?.results ?? []}
          rowKey={(row) => row.id}
          loading={loading}
          emptyVariant="generic"
          emptyTitle="No campus users found"
          emptyDescription="Add users individually or bulk import from a CSV template."
          emptyAction={
            <Button
              variant="primary"
              size="sm"
              onClick={() => setCreateOpen(true)}
              icon={<UserPlus className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Add User
            </Button>
          }
        />

        {data && data.count > 0 && (
          <Pagination
            page={page}
            pageSize={data.page_size ?? 10}
            totalCount={data.count}
            onPageChange={setPage}
          />
        )}
      </Card>

      <CreateUserModal
        open={createOpen}
        canteens={canteens}
        onClose={() => setCreateOpen(false)}
        onCreated={() => void loadUsers()}
      />

      <BulkUploadUsersModal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        onUploaded={() => void loadUsers()}
      />
    </div>
  );
}
