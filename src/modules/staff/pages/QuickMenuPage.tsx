import { RefreshCw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { listCanteenMenuItems, updateMenuItemSoldOut } from '../../../api/canteensApi';
import {
  Button,
  Card,
  DataTable,
  ErrorBanner,
  SearchInput,
  SelectFilter,
  StatusPill,
  useToast,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { useAuth } from '../../../core/auth';
import { isMockModeEnabled } from '../../../core/config/env';
import { getSupabaseClient } from '../../../core/supabase/client';
import type { MenuItemDto } from '../../../types/canteens';
import { TagSpecialModal } from '../components/TagSpecialModal';

export function QuickMenuPage() {
  const { profile } = useAuth();
  const { pushToast } = useToast();

  const [items, setItems] = useState<MenuItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'sold_out' | 'special'>('all');
  const [togglingIds, setTogglingIds] = useState<Set<string>>(() => new Set());
  const [specialTarget, setSpecialTarget] = useState<MenuItemDto | null>(null);

  const loadItems = useCallback(
    async (signal?: AbortSignal) => {
      const canteenId = profile?.canteen_id;
      if (!canteenId) {
        setItems([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const list = await listCanteenMenuItems(canteenId, signal);
        setItems(list);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(getErrorMessage(err, 'Failed to load canteen menu items.'));
      } finally {
        setLoading(false);
      }
    },
    [profile?.canteen_id],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadItems(controller.signal);
    return () => controller.abort();
  }, [loadItems]);

  useEffect(() => {
    const canteenId = profile?.canteen_id;
    if (isMockModeEnabled() || !canteenId) return;

    let channel: ReturnType<ReturnType<typeof getSupabaseClient>['channel']> | null = null;
    try {
      const supabase = getSupabaseClient();
      channel = supabase
        .channel(`menu-items-${canteenId}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'menu_items',
            filter: `canteen_id=eq.${canteenId}`,
          },
          () => {
            void loadItems();
          },
        )
        .subscribe();
    } catch {
      // Ignore realtime errors
    }

    return () => {
      if (channel) {
        try {
          const supabase = getSupabaseClient();
          void supabase.removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [profile?.canteen_id, loadItems]);

  const categories = useMemo(
    () => Array.from(new Set(items.map((i) => i.category))).sort(),
    [items],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const shortDesc = (item.short_description ?? item.description ?? '').toLowerCase();
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q) &&
        !shortDesc.includes(q)
      ) {
        return false;
      }
      if (categoryFilter && item.category !== categoryFilter) return false;
      if (statusFilter === 'sold_out' && !item.is_sold_out) return false;
      if (statusFilter === 'special' && !item.is_special) return false;
      return true;
    });
  }, [items, search, categoryFilter, statusFilter]);

  const handleToggleSoldOut = async (item: MenuItemDto) => {
    const nextSoldOut = !item.is_sold_out;
    setTogglingIds((prev) => new Set(prev).add(item.id));
    try {
      const updated = await updateMenuItemSoldOut(item.id, { is_sold_out: nextSoldOut });
      setItems((prev) => prev.map((row) => (row.id === updated.id ? { ...row, ...updated } : row)));
      pushToast(
        nextSoldOut
          ? `"${item.name}" marked Sold Out.`
          : `"${item.name}" is back Available.`,
        'info',
      );
    } catch (err) {
      pushToast(getErrorMessage(err, 'Failed to toggle sold-out state.'), 'error');
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const columns: TableColumn<MenuItemDto>[] = [
    {
      key: 'name',
      header: 'Menu Item',
      render: (row) => {
        const isVeg = row.veg_non_veg
          ? row.veg_non_veg.toUpperCase() === 'VEG'
          : Boolean(row.is_veg);
        const shortDesc = (row.short_description ?? row.description ?? '').trim();
        return (
          <div className="flex items-start gap-2.5">
            <span
              title={isVeg ? 'Veg' : 'Non-Veg'}
              className={`mt-1 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-xs border ${
                isVeg ? 'border-emerald-600' : 'border-rose-600'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              />
            </span>
            <div className="min-w-0">
              <p className="font-medium text-slate-900">{row.name}</p>
              {shortDesc && (
                <p className="mt-0.5 line-clamp-2 max-w-md text-xs text-slate-500">{shortDesc}</p>
              )}
              <p className="mt-0.5 text-xs text-slate-400">{row.category}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'price',
      header: 'Price',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-sm font-medium text-slate-900 tabular-nums">
          ₹{Number(row.price ?? 0).toFixed(0)}
        </span>
      ),
    },
    {
      key: 'special',
      header: 'Special Highlight',
      render: (row) =>
        row.is_special ? (
          <StatusPill label={row.special_tag ?? 'Special'} tone="amber" />
        ) : (
          <span className="text-xs text-slate-400">Standard</span>
        ),
    },
    {
      key: 'sold_out',
      header: 'Availability',
      render: (row) => {
        const busy = togglingIds.has(row.id);
        return (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              role="switch"
              aria-checked={!row.is_sold_out}
              aria-label={`Toggle availability for ${row.name}`}
              disabled={busy}
              onClick={() => void handleToggleSoldOut(row)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:outline-none disabled:opacity-50 ${
                row.is_sold_out ? 'bg-rose-500' : 'bg-emerald-500'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  row.is_sold_out ? 'translate-x-0' : 'translate-x-5'
                }`}
              />
            </button>
            <span
              className={`text-xs font-semibold ${
                row.is_sold_out ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {row.is_sold_out ? 'Sold Out' : 'Available'}
            </span>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setSpecialTarget(row)}
          icon={<Sparkles className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />}
        >
          Tag as Special
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Quick Menu &amp; Daily Specials
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Instantly toggle sold-out status and spotlight daily specials in real time.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => void loadItems()}
          icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Refresh Menu
        </Button>
      </div>

      {error && (
        <ErrorBanner
          title="Unable to Load Menu"
          message={error}
          onRetry={() => void loadItems()}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search menu item or category..."
              className="w-full sm:w-64"
            />
            <SelectFilter
              id="menu-category-filter"
              value={categoryFilter}
              onChange={setCategoryFilter}
              placeholder="All Categories"
              options={categories.map((c) => ({ value: c, label: c }))}
              className="w-44"
            />
            <SelectFilter
              id="menu-status-filter"
              value={statusFilter === 'all' ? '' : statusFilter}
              onChange={(val) => setStatusFilter((val || 'all') as 'all' | 'sold_out' | 'special')}
              placeholder="All Items"
              options={[
                { value: 'special', label: 'Daily Specials Only' },
                { value: 'sold_out', label: 'Sold Out Only' },
              ]}
              className="w-44"
            />
          </div>

          <span className="text-xs text-slate-500 tabular-nums">{filtered.length} item(s)</span>
        </div>

        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(row) => row.id}
          loading={loading}
          emptyVariant="generic"
          emptyTitle="No menu items match"
          emptyDescription="Try clearing your search or category filter."
        />
      </Card>

      <TagSpecialModal
        item={specialTarget}
        onClose={() => setSpecialTarget(null)}
        onUpdated={(updated) =>
          setItems((prev) =>
            prev.map((row) => (row.id === updated.id ? { ...row, ...updated } : row)),
          )
        }
      />
    </div>
  );
}
