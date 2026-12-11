import { ArrowLeft, LogOut, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { listCanteenMenuItems, listCanteens } from '../../../api/canteensApi';
import { SkipTrayLogo } from '../../../components/graphics';
import {
  Button,
  Card,
  CardBody,
  EmptyState,
  ErrorBanner,
  SearchInput,
  SelectFilter,
  StatusPill,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { getHomePathForRole, isWebPortalRole, useAuth } from '../../../core/auth';
import { useTenant } from '../../../core/tenant';
import { formatTenantDomain } from '../../../core/utils/formatters';
import { isSafeHttpUrl } from '../../../core/utils/validators';
import type { CanteenDto, MenuItemDto } from '../../../types/canteens';
import { CustomerMenuCard } from '../components/CustomerMenuCard';
import { filterCustomerMenuItems } from '../utils';

export function CustomerMenuPage() {
  const { profile, signOut } = useAuth();
  const { settings, tenantSlug } = useTenant();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [canteens, setCanteens] = useState<CanteenDto[]>([]);
  const [selectedCanteenId, setSelectedCanteenId] = useState<string>(
    searchParams.get('canteen_id') ?? '',
  );
  const [items, setItems] = useState<MenuItemDto[]>([]);

  const [canteensLoading, setCanteensLoading] = useState(true);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available'>('all');

  const operatorHome = isWebPortalRole(profile?.role) ? getHomePathForRole(profile?.role) : null;

  const loadCanteens = useCallback(
    async (signal?: AbortSignal) => {
      setCanteensLoading(true);
      setError(null);
      try {
        const list = await listCanteens(signal);
        const activeCanteens = list.filter((c) => c.is_active);
        const visibleCanteens = activeCanteens.length > 0 ? activeCanteens : list;
        setCanteens(visibleCanteens);

        const paramId = searchParams.get('canteen_id');
        const matched =
          visibleCanteens.find((c) => c.id === paramId) ?? visibleCanteens[0] ?? null;
        setSelectedCanteenId(matched?.id ?? '');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(getErrorMessage(err, 'Failed to load campus canteens.'));
      } finally {
        setCanteensLoading(false);
      }
    },
    [searchParams],
  );

  const loadMenuItems = useCallback(async (canteenId: string, signal?: AbortSignal) => {
    if (!canteenId) {
      setItems([]);
      setItemsLoading(false);
      return;
    }
    setItemsLoading(true);
    setError(null);
    try {
      const list = await listCanteenMenuItems(canteenId, signal);
      setItems(list);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(getErrorMessage(err, 'Failed to load menu items.'));
    } finally {
      setItemsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadCanteens(controller.signal);
    return () => controller.abort();
  }, [loadCanteens]);

  useEffect(() => {
    if (!selectedCanteenId) {
      setItems([]);
      return;
    }
    const controller = new AbortController();
    void loadMenuItems(selectedCanteenId, controller.signal);
    return () => controller.abort();
  }, [selectedCanteenId, loadMenuItems]);

  const categories = useMemo(
    () => Array.from(new Set(items.map((item) => item.category).filter(Boolean))).sort(),
    [items],
  );

  const filteredItems = useMemo(
    () =>
      filterCustomerMenuItems(items, {
        query: search,
        category: categoryFilter,
        availableOnly: availabilityFilter === 'available',
      }),
    [items, search, categoryFilter, availabilityFilter],
  );

  const selectedCanteen = useMemo(
    () => canteens.find((c) => c.id === selectedCanteenId) ?? null,
    [canteens, selectedCanteenId],
  );

  const handleCanteenChange = (nextId: string) => {
    setSelectedCanteenId(nextId);
    setCategoryFilter('');
    const nextParams = new URLSearchParams(searchParams);
    if (nextId) {
      nextParams.set('canteen_id', nextId);
    } else {
      nextParams.delete('canteen_id');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const loading = canteensLoading || itemsLoading;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {isSafeHttpUrl(settings.logo_url) ? (
              <img
                src={settings.logo_url!}
                alt={settings.display_name}
                className="h-9 w-9 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-0.5"
              />
            ) : (
              <SkipTrayLogo subtitle={`${settings.display_name} · Web Menu`} />
            )}
            {isSafeHttpUrl(settings.logo_url) && (
              <div className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-semibold text-slate-900">
                  {settings.display_name}
                </span>
                <span className="block truncate text-[11px] font-medium text-slate-500">
                  Campus Web Menu
                </span>
              </div>
            )}
            {tenantSlug && (
              <span className="hidden rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-500 sm:inline-block">
                {formatTenantDomain(tenantSlug)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {operatorHome && (
              <Link
                to={operatorHome}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Portal Home
              </Link>
            )}
            {profile && (
              <div className="hidden items-center gap-2 sm:flex">
                <span className="text-xs font-medium text-slate-700">{profile.name}</span>
                <StatusPill label={profile.role} tone="indigo" />
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void handleSignOut()}
              icon={<LogOut className="h-4 w-4" aria-hidden="true" />}
            >
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              {selectedCanteen ? `${selectedCanteen.name} — Menu` : 'Campus Web Menu'}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Browse available dishes, descriptions, pricing, and live availability across campus
              canteens.
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            loading={loading}
            onClick={() => {
              if (selectedCanteenId) {
                void loadMenuItems(selectedCanteenId);
              } else {
                void loadCanteens();
              }
            }}
            icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Refresh Menu
          </Button>
        </div>

        {error && (
          <ErrorBanner
            title="Unable to Load Menu"
            message={error}
            onRetry={() => {
              if (selectedCanteenId) {
                void loadMenuItems(selectedCanteenId);
              } else {
                void loadCanteens();
              }
            }}
          />
        )}

        <Card>
          <CardBody className="flex flex-wrap items-end justify-between gap-3 p-4">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search dishes, categories, or descriptions..."
              ariaLabel="Search menu items"
              className="w-full sm:max-w-sm"
            />
            <div className="flex flex-wrap items-center gap-3">
              {canteens.length > 1 && (
                <SelectFilter
                  id="customer-menu-canteen-filter"
                  value={selectedCanteenId}
                  onChange={handleCanteenChange}
                  options={canteens.map((c) => ({ value: c.id, label: c.name }))}
                />
              )}
              <SelectFilter
                id="customer-menu-category-filter"
                value={categoryFilter}
                onChange={setCategoryFilter}
                placeholder="All Categories"
                options={categories.map((cat) => ({ value: cat, label: cat }))}
              />
              <SelectFilter
                id="customer-menu-availability-filter"
                value={availabilityFilter}
                onChange={(val) => setAvailabilityFilter(val === 'available' ? 'available' : 'all')}
                options={[
                  { value: 'all', label: 'All Items' },
                  { value: 'available', label: 'Available Only' },
                ]}
              />
            </div>
          </CardBody>
        </Card>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="h-4 w-24 rounded bg-slate-200" />
                <div className="mt-3 h-5 w-2/3 rounded bg-slate-200" />
                <div className="mt-2 h-4 w-full rounded bg-slate-100" />
                <div className="mt-8 h-4 w-1/3 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : canteens.length === 0 ? (
          <Card>
            <CardBody className="py-12">
              <EmptyState
                variant="generic"
                title="No active canteens available"
                description="Campus canteens have not published active menus yet."
              />
            </CardBody>
          </Card>
        ) : filteredItems.length === 0 ? (
          <Card>
            <CardBody className="py-12">
              <EmptyState
                variant={search || categoryFilter || availabilityFilter !== 'all' ? 'search' : 'generic'}
                title={items.length === 0 ? 'No menu items published yet' : 'No matching menu items'}
                description={
                  items.length === 0
                    ? 'This canteen has not added any items to its menu yet.'
                    : 'Adjust your search query or filters to see other dishes.'
                }
              />
            </CardBody>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => (
              <CustomerMenuCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
