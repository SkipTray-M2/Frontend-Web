import {
  AlertTriangle,
  Boxes,
  ChefHat,
  Clock,
  MessageSquareWarning,
  Percent,
  RefreshCw,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getCanteenSchedule,
  getCanteenTaxConfig,
  listCanteenStaff,
  listInventoryProducts,
} from '../../../api/canteenAdminApi';
import { listCanteenMenuItems, listCanteens } from '../../../api/canteensApi';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ErrorBanner,
  KpiCard,
  SkeletonRows,
  StatusPill,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { useAuth } from '../../../core/auth';
import type {
  CanteenScheduleDto,
  CanteenStaffDto,
  CanteenTaxConfigDto,
  InvProductDto,
} from '../../../types/canteenAdmin';
import type { CanteenDto, MenuItemDto } from '../../../types/canteens';
import { MissingCanteenNotice } from '../components/MissingCanteenNotice';

export function OverviewPage() {
  const { profile } = useAuth();
  const canteenId = profile?.canteen_id ?? null;

  const [canteen, setCanteen] = useState<CanteenDto | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItemDto[]>([]);
  const [products, setProducts] = useState<InvProductDto[]>([]);
  const [staff, setStaff] = useState<CanteenStaffDto[]>([]);
  const [schedule, setSchedule] = useState<CanteenScheduleDto | null>(null);
  const [taxConfig, setTaxConfig] = useState<CanteenTaxConfigDto | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(
    async (signal?: AbortSignal) => {
      if (!canteenId) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      const [
        canteensRes,
        menuRes,
        inventoryRes,
        staffRes,
        scheduleRes,
        taxRes,
      ] = await Promise.allSettled([
        listCanteens(signal),
        listCanteenMenuItems(canteenId, signal),
        listInventoryProducts(canteenId, signal),
        listCanteenStaff(signal),
        getCanteenSchedule(canteenId, signal),
        getCanteenTaxConfig(canteenId, signal),
      ]);

      const wasAborted = [canteensRes, menuRes, inventoryRes, staffRes, scheduleRes, taxRes].some(
        (res) =>
          res.status === 'rejected' &&
          res.reason instanceof DOMException &&
          res.reason.name === 'AbortError',
      );
      if (wasAborted) return;

      const failures: string[] = [];

      if (canteensRes.status === 'fulfilled') {
        const matched = canteensRes.value.find((c) => c.id === canteenId) ?? null;
        setCanteen(matched);
      }
      if (menuRes.status === 'fulfilled') {
        setMenuItems(menuRes.value);
      } else {
        failures.push(getErrorMessage(menuRes.reason, 'Menu items failed to load.'));
      }

      if (inventoryRes.status === 'fulfilled') {
        setProducts(inventoryRes.value);
      } else {
        failures.push(getErrorMessage(inventoryRes.reason, 'Inventory failed to load.'));
      }

      if (staffRes.status === 'fulfilled') {
        setStaff(staffRes.value);
      } else {
        failures.push(getErrorMessage(staffRes.reason, 'Staff list failed to load.'));
      }

      if (scheduleRes.status === 'fulfilled') {
        setSchedule(scheduleRes.value);
      } else {
        failures.push(getErrorMessage(scheduleRes.reason, 'Schedule config failed to load.'));
      }

      if (taxRes.status === 'fulfilled') {
        setTaxConfig(taxRes.value);
      } else {
        failures.push(getErrorMessage(taxRes.reason, 'GST config failed to load.'));
      }

      if (failures.length > 0) {
        setError(failures[0] ?? 'Some canteen metrics could not be loaded.');
      }
      setLoading(false);
    },
    [canteenId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => controller.abort();
  }, [loadOverview]);

  if (!canteenId) {
    return <MissingCanteenNotice />;
  }

  const availableItemsCount = menuItems.filter((i) => !i.is_sold_out).length;
  const soldOutItems = menuItems.filter((i) => i.is_sold_out);
  const specialsCount = menuItems.filter((i) => i.is_special).length;
  const lowStockProducts = products.filter((p) => p.current_stock <= p.min_stock);
  const pendingStaffCount = staff.filter((s) => s.must_change_password).length;
  const gstPercent = taxConfig ? Number(taxConfig.gst_rate_percent) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {canteen ? `${canteen.name} Overview` : 'Canteen Admin Overview'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live snapshot of menu availability, inventory alerts, counter staff, and operating rules
            {canteen ? ` (${canteen.code})` : ''}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadOverview()}
            loading={loading}
            icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Refresh
          </Button>
          <Link to="/staff/kitchen">
            <Button
              size="sm"
              icon={<ChefHat className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Open Kitchen Counter
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <ErrorBanner
          title="Partial Load Issue"
          message={error}
          onRetry={() => void loadOverview()}
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Active Menu Items"
          value={`${availableItemsCount} / ${menuItems.length}`}
          subtitle={`${specialsCount} special${specialsCount === 1 ? '' : 's'} · ${soldOutItems.length} sold out`}
          tone="indigo"
          loading={loading}
          icon={<UtensilsCrossed className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="Stock & Sold-Out Alerts"
          value={lowStockProducts.length + soldOutItems.length}
          subtitle={`${lowStockProducts.length} low/empty stock · ${soldOutItems.length} menu sold out`}
          tone={lowStockProducts.length + soldOutItems.length > 0 ? 'rose' : 'emerald'}
          loading={loading}
          icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="Counter Staff"
          value={staff.length}
          subtitle={
            pendingStaffCount > 0
              ? `${pendingStaffCount} pending password setup`
              : 'All staff credentials active'
          }
          tone="slate"
          loading={loading}
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="GST Configuration"
          value={taxConfig ? `${gstPercent}%` : '—'}
          subtitle={taxConfig?.gstin ? `GSTIN: ${taxConfig.gstin}` : 'GSTIN not configured'}
          tone="emerald"
          loading={loading}
          icon={<Percent className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Operating Schedule &amp; GST</h2>
              <p className="text-xs text-slate-500">
                Lunch pickup window configuration and tax rules
              </p>
            </div>
            <Link
              to="/canteen-admin/settings"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Configure
            </Link>
          </CardHeader>
          <CardBody>
            {loading && !schedule ? (
              <SkeletonRows rows={3} columns={2} />
            ) : schedule ? (
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium text-slate-500">Lunch Pre-Ordering</dt>
                  <dd className="mt-1">
                    <StatusPill
                      label={schedule.is_lunch_enabled ? 'Enabled' : 'Disabled'}
                      tone={schedule.is_lunch_enabled ? 'emerald' : 'slate'}
                    />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Slot Mode</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {schedule.slot_mode === 'CUSTOM'
                      ? `CUSTOM (${schedule.custom_slots.length} windows)`
                      : `FIXED (${schedule.slot_duration_minutes}m intervals)`}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Service Hours</dt>
                  <dd className="mt-1 inline-flex items-center gap-1.5 font-mono text-slate-900">
                    <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {schedule.service_start_time} – {schedule.service_end_time}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Sunday Operations</dt>
                  <dd className="mt-1">
                    <StatusPill
                      label={schedule.is_sunday_closed ? 'Closed on Sundays' : 'Open Sundays'}
                      tone={schedule.is_sunday_closed ? 'amber' : 'emerald'}
                    />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">GST Pricing Mode</dt>
                  <dd className="mt-1 font-medium text-slate-900">
                    {taxConfig?.is_tax_inclusive ? 'Tax Inclusive' : 'Exclusive (Added at Checkout)'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Slot Capacity / Parallelism</dt>
                  <dd className="mt-1 font-medium text-slate-900 tabular-nums">
                    {schedule.default_slot_capacity} orders / slot · {schedule.kitchen_parallelism} parallel
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-slate-500">Schedule settings unavailable.</p>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Stock &amp; Menu Alerts</h2>
              <p className="text-xs text-slate-500">
                Inventory items at or below minimum threshold and sold-out dishes
              </p>
            </div>
            <Link
              to="/canteen-admin/inventory"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Open Ledger
            </Link>
          </CardHeader>
          <CardBody>
            {loading && products.length === 0 && menuItems.length === 0 ? (
              <SkeletonRows rows={3} columns={2} />
            ) : lowStockProducts.length === 0 && soldOutItems.length === 0 ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                All tracked inventory products are above minimum stock levels and menu items are
                available.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {lowStockProducts.slice(0, 4).map((prod) => (
                  <li key={prod.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{prod.product_name}</p>
                      <p className="text-xs text-slate-500">
                        Stock {prod.current_stock} (min {prod.min_stock})
                      </p>
                    </div>
                    <StatusPill
                      label={prod.current_stock === 0 ? 'Out of Stock' : 'Low Stock'}
                      tone={prod.current_stock === 0 ? 'rose' : 'amber'}
                    />
                  </li>
                ))}
                {soldOutItems.slice(0, 4).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500">Menu · {item.category}</p>
                    </div>
                    <StatusPill label="Menu Sold Out" tone="rose" />
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold text-slate-900">Quick Actions</h2>
        </CardHeader>
        <CardBody>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              to="/canteen-admin/menu"
              className="flex items-center gap-3 rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
            >
              <UtensilsCrossed className="h-5 w-5 shrink-0 text-indigo-600" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-slate-900">Manage Menu</p>
                <p className="text-xs text-slate-500">Add, edit, or price items</p>
              </div>
            </Link>
            <Link
              to="/canteen-admin/inventory"
              className="flex items-center gap-3 rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
            >
              <Boxes className="h-5 w-5 shrink-0 text-indigo-600" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-slate-900">Adjust Inventory</p>
                <p className="text-xs text-slate-500">Restock &amp; wastage ledger</p>
              </div>
            </Link>
            <Link
              to="/canteen-admin/staff"
              className="flex items-center gap-3 rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
            >
              <Users className="h-5 w-5 shrink-0 text-indigo-600" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-slate-900">Provision Staff</p>
                <p className="text-xs text-slate-500">Add counter operators</p>
              </div>
            </Link>
            <Link
              to="/canteen-admin/reviews"
              className="flex items-center gap-3 rounded-lg border border-slate-200 p-3.5 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
            >
              <MessageSquareWarning
                className="h-5 w-5 shrink-0 text-indigo-600"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-medium text-slate-900">Reviews &amp; No-Shows</p>
                <p className="text-xs text-slate-500">Ratings &amp; 15m strike queue</p>
              </div>
            </Link>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
