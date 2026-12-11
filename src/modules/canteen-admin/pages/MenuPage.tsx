import { Pencil, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { listInventoryProducts } from '../../../api/canteenAdminApi';
import {
  deleteCanteenMenuItem,
  listCanteenMenuItems,
  updateMenuItemSoldOut,
} from '../../../api/canteensApi';
import {
  Button,
  Card,
  DataTable,
  ErrorBanner,
  Modal,
  SearchInput,
  SelectFilter,
  StatusPill,
  useToast,
  type TableColumn,
} from '../../../components/ui';
import { AppApiError, getErrorMessage } from '../../../core/api';
import { useAuth } from '../../../core/auth';
import type { InvProductDto } from '../../../types/canteenAdmin';
import type { MenuItemDto } from '../../../types/canteens';
import { MenuItemModal } from '../components/MenuItemModal';
import { MissingCanteenNotice } from '../components/MissingCanteenNotice';
import { formatInr, getVegLabel, getVegTone, resolveVegType } from '../utils';

export function MenuPage() {
  const { profile } = useAuth();
  const { pushToast } = useToast();
  const canteenId = profile?.canteen_id ?? null;

  const [items, setItems] = useState<MenuItemDto[]>([]);
  const [inventoryProducts, setInventoryProducts] = useState<InvProductDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');

  const [togglingIds, setTogglingIds] = useState<Set<string>>(() => new Set());
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<MenuItemDto | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<MenuItemDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBlockedInUse, setDeleteBlockedInUse] = useState(false);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      if (!canteenId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const [menuList, invResult] = await Promise.all([
          listCanteenMenuItems(canteenId, signal),
          listInventoryProducts(canteenId, signal).catch((err) => {
            if (err instanceof DOMException && err.name === 'AbortError') throw err;
            return [] as InvProductDto[];
          }),
        ]);
        setItems(menuList);
        setInventoryProducts(invResult);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(getErrorMessage(err, 'Failed to load menu items.'));
      } finally {
        setLoading(false);
      }
    },
    [canteenId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const categories = useMemo(() => {
    const unique = new Set(items.map((item) => item.category).filter(Boolean));
    return Array.from(unique).sort();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter && item.category !== categoryFilter) return false;
      if (availabilityFilter === 'available' && item.is_sold_out) return false;
      if (availabilityFilter === 'sold_out' && !item.is_sold_out) return false;
      if (availabilityFilter === 'special' && !item.is_special) return false;
      if (!q) return true;
      const shortDesc = (item.short_description ?? item.description ?? '').toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        shortDesc.includes(q) ||
        (item.special_tag ?? '').toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter, availabilityFilter]);

  const handleToggleSoldOut = async (item: MenuItemDto) => {
    const nextSoldOut = !item.is_sold_out;
    setTogglingIds((prev) => new Set(prev).add(item.id));
    try {
      const updated = await updateMenuItemSoldOut(item.id, { is_sold_out: nextSoldOut });
      setItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, ...updated } : row)));
      pushToast(
        nextSoldOut ? `Marked "${item.name}" as sold out.` : `"${item.name}" is back in stock.`,
        'success',
      );
    } catch (err) {
      pushToast(getErrorMessage(err, 'Failed to update availability.'), 'error');
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const openCreateModal = () => {
    setEditTarget(null);
    setModalOpen(true);
  };

  const openEditModal = (item: MenuItemDto) => {
    setEditTarget(item);
    setModalOpen(true);
  };

  const openDeleteModal = (item: MenuItemDto) => {
    setDeleteTarget(item);
    setDeleteError(null);
    setDeleteBlockedInUse(false);
  };

  const handleConfirmDelete = async () => {
    if (!canteenId || !deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    setDeleteBlockedInUse(false);

    try {
      await deleteCanteenMenuItem(canteenId, deleteTarget.id);
      setItems((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      pushToast(`Deleted "${deleteTarget.name}" from menu.`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      const isInUse =
        err instanceof AppApiError && (err.code === 'MENU_ITEM_IN_USE' || err.status === 409);
      const message = getErrorMessage(err, 'Failed to delete menu item.');
      setDeleteBlockedInUse(isInUse);
      setDeleteError(message);
      pushToast(message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (!canteenId) {
    return <MissingCanteenNotice />;
  }

  const columns: TableColumn<MenuItemDto>[] = [
    {
      key: 'name',
      header: 'Menu Item',
      render: (item) => {
        const shortDesc = (item.short_description ?? item.description ?? '').trim();
        return (
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-slate-900">{item.name}</span>
              {item.is_special && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {item.special_tag || 'Special'}
                </span>
              )}
            </div>
            {shortDesc && (
              <p className="mt-0.5 line-clamp-2 max-w-md text-xs text-slate-500">{shortDesc}</p>
            )}
          </div>
        );
      },
    },
    {
      key: 'dietary',
      header: 'Dietary',
      render: (item) => {
        const vegType = resolveVegType(item);
        return <StatusPill label={getVegLabel(vegType)} tone={getVegTone(vegType)} />;
      },
    },
    {
      key: 'category',
      header: 'Category',
      render: (item) => <span className="text-slate-700">{item.category}</span>,
    },
    {
      key: 'price',
      header: 'Price & Prep',
      render: (item) => (
        <div className="tabular-nums">
          <p className="font-medium text-slate-900">{formatInr(item.price)}</p>
          <p className="text-xs text-slate-500">
            {item.prep_time_minutes ?? 15}m
            {item.gst_rate_percent !== undefined && item.gst_rate_percent !== null
              ? ` · GST ${Number(item.gst_rate_percent)}%`
              : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'availability',
      header: 'Availability',
      render: (item) => (
        <div className="flex items-center gap-2">
          <StatusPill
            label={item.is_sold_out ? 'Sold Out' : 'Available'}
            tone={item.is_sold_out ? 'rose' : 'emerald'}
          />
          <Button
            size="sm"
            variant="ghost"
            loading={togglingIds.has(item.id)}
            onClick={() => void handleToggleSoldOut(item)}
          >
            {item.is_sold_out ? 'Restock' : 'Mark Sold Out'}
          </Button>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (item) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => openEditModal(item)}
            icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openDeleteModal(item)}
            aria-label={`Delete ${item.name}`}
            icon={<Trash2 className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Menu Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create dishes, edit pricing or GST overrides, link inventory stock, and manage item
            availability.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadData()}
            loading={loading}
            icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={openCreateModal}
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Add Menu Item
          </Button>
        </div>
      </div>

      {error && (
        <ErrorBanner
          title="Unable to Load Menu"
          message={error}
          onRetry={() => void loadData()}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search items by name or category..."
            ariaLabel="Search menu items"
            className="w-full sm:max-w-xs"
          />
          <div className="flex flex-wrap items-center gap-3">
            <SelectFilter
              id="menu-category-filter"
              value={categoryFilter}
              onChange={setCategoryFilter}
              placeholder="All Categories"
              options={categories.map((cat) => ({ value: cat, label: cat }))}
            />
            <SelectFilter
              id="menu-availability-filter"
              value={availabilityFilter}
              onChange={setAvailabilityFilter}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'available', label: 'Available Only' },
                { value: 'sold_out', label: 'Sold Out Only' },
                { value: 'special', label: "Today's Specials" },
              ]}
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={filteredItems}
          rowKey={(item) => item.id}
          loading={loading}
          emptyVariant={search || categoryFilter ? 'search' : 'generic'}
          emptyTitle={
            items.length === 0 ? 'No menu items created yet' : 'No matching menu items'
          }
          emptyDescription={
            items.length === 0
              ? 'Add your first dish or packaged beverage to make it available for ordering.'
              : 'Adjust your search or category filter to find items.'
          }
          emptyAction={
            items.length === 0 ? (
              <Button
                size="sm"
                onClick={openCreateModal}
                icon={<Plus className="h-4 w-4" aria-hidden="true" />}
              >
                Add Menu Item
              </Button>
            ) : undefined
          }
        />
      </Card>

      <MenuItemModal
        open={modalOpen}
        canteenId={canteenId}
        item={editTarget}
        inventoryProducts={inventoryProducts}
        existingCategories={categories}
        onClose={() => setModalOpen(false)}
        onSaved={(saved, isEdit) => {
          setItems((prev) =>
            isEdit ? prev.map((row) => (row.id === saved.id ? saved : row)) : [saved, ...prev],
          );
        }}
      />

      <Modal
        open={Boolean(deleteTarget)}
        title="Delete Menu Item"
        description={
          deleteTarget
            ? `Permanently remove "${deleteTarget.name}" from the canteen menu?`
            : undefined
        }
        onClose={() => setDeleteTarget(null)}
        disableClose={deleting}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            {deleteBlockedInUse && deleteTarget && !deleteTarget.is_sold_out && (
              <Button
                variant="primary"
                onClick={async () => {
                  const target = deleteTarget;
                  setDeleteTarget(null);
                  await handleToggleSoldOut(target);
                }}
              >
                Mark Sold Out Instead
              </Button>
            )}
            <Button variant="danger" onClick={() => void handleConfirmDelete()} loading={deleting}>
              Delete Item
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-slate-600">
          <p>
            If past or active orders reference this dish, deletion is blocked to preserve order
            history. In that case, mark the item as sold out instead.
          </p>
          {deleteError && <ErrorBanner title="Deletion Blocked" message={deleteError} />}
        </div>
      </Modal>
    </div>
  );
}
