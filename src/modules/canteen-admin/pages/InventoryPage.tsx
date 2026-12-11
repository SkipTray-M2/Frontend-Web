import { AlertTriangle, ArrowDownUp, Boxes, PackageX, Plus, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { listInventoryLedger, listInventoryProducts } from '../../../api/canteenAdminApi';
import {
  Button,
  Card,
  CardHeader,
  DataTable,
  ErrorBanner,
  KpiCard,
  Pagination,
  SearchInput,
  SelectFilter,
  StatusPill,
  type PillTone,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { useAuth } from '../../../core/auth';
import { formatAuditTimestamp } from '../../../core/utils/formatters';
import type {
  InvProductDto,
  StockMovementResponse,
  StockTransactionDto,
} from '../../../types/canteenAdmin';
import type { PaginatedResponse } from '../../../types/common';
import { AddProductModal } from '../components/AddProductModal';
import { MissingCanteenNotice } from '../components/MissingCanteenNotice';
import { StockAdjustModal } from '../components/StockAdjustModal';
import { formatInr } from '../utils';

const LEDGER_PAGE_SIZE = 20;

function getTransactionTone(txType: string): PillTone {
  const upper = txType.toUpperCase();
  if (upper === 'IN' || upper === 'STOCK_IN') return 'emerald';
  if (upper === 'WASTE' || upper === 'WASTAGE' || upper === 'OUT') return 'rose';
  return 'indigo';
}

export function InventoryPage() {
  const { profile } = useAuth();
  const canteenId = profile?.canteen_id ?? null;

  const [products, setProducts] = useState<InvProductDto[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [ledgerData, setLedgerData] = useState<PaginatedResponse<StockTransactionDto> | null>(null);
  const [ledgerLoading, setLedgerLoading] = useState(true);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerProductFilter, setLedgerProductFilter] = useState('');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('all');

  const [addOpen, setAddOpen] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<InvProductDto | null>(null);

  const loadProducts = useCallback(
    async (signal?: AbortSignal) => {
      if (!canteenId) {
        setProductsLoading(false);
        return;
      }
      setProductsLoading(true);
      setProductsError(null);
      try {
        const list = await listInventoryProducts(canteenId, signal);
        setProducts(list);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setProductsError(getErrorMessage(err, 'Failed to load inventory products.'));
      } finally {
        setProductsLoading(false);
      }
    },
    [canteenId],
  );

  const loadLedger = useCallback(
    async (signal?: AbortSignal) => {
      if (!canteenId) {
        setLedgerLoading(false);
        return;
      }
      setLedgerLoading(true);
      setLedgerError(null);
      try {
        const res = await listInventoryLedger(
          canteenId,
          {
            productId: ledgerProductFilter || undefined,
            page: ledgerPage,
            limit: LEDGER_PAGE_SIZE,
          },
          signal,
        );
        setLedgerData(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setLedgerError(getErrorMessage(err, 'Failed to load stock movement ledger.'));
      } finally {
        setLedgerLoading(false);
      }
    },
    [canteenId, ledgerProductFilter, ledgerPage],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadProducts(controller.signal);
    return () => controller.abort();
  }, [loadProducts]);

  useEffect(() => {
    const controller = new AbortController();
    void loadLedger(controller.signal);
    return () => controller.abort();
  }, [loadLedger]);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((prod) => {
      if (typeFilter && prod.product_type !== typeFilter) return false;
      if (stockFilter === 'out' && prod.current_stock !== 0) return false;
      if (stockFilter === 'low' && prod.current_stock > prod.min_stock) return false;
      if (!q) return true;
      return (
        prod.product_name.toLowerCase().includes(q) ||
        (prod.sku ?? '').toLowerCase().includes(q) ||
        (prod.category ?? '').toLowerCase().includes(q)
      );
    });
  }, [products, search, typeFilter, stockFilter]);

  if (!canteenId) {
    return <MissingCanteenNotice />;
  }

  const outOfStockCount = products.filter((p) => p.current_stock === 0).length;
  const lowStockCount = products.filter(
    (p) => p.current_stock > 0 && p.current_stock <= p.min_stock,
  ).length;

  const handleAdjusted = (result: StockMovementResponse) => {
    setProducts((prev) =>
      prev.map((row) => (row.id === result.product.id ? result.product : row)),
    );
    setLedgerPage(1);
    void loadLedger();
  };

  const productColumns: TableColumn<InvProductDto>[] = [
    {
      key: 'product_name',
      header: 'Product',
      render: (prod) => (
        <div>
          <p className="font-medium text-slate-900">{prod.product_name}</p>
          <p className="text-xs text-slate-500">
            {prod.sku ? `SKU: ${prod.sku}` : 'No SKU'}
            {prod.category ? ` · ${prod.category}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'product_type',
      header: 'Type',
      render: (prod) => <StatusPill label={prod.product_type.replace('_', ' ')} tone="slate" />,
    },
    {
      key: 'prices',
      header: 'Price / Cost',
      render: (prod) => (
        <div className="tabular-nums">
          <p className="font-medium text-slate-900">{formatInr(prod.selling_price)}</p>
          <p className="text-xs text-slate-500">Cost: {formatInr(prod.purchase_price)}</p>
        </div>
      ),
    },
    {
      key: 'stock',
      header: 'Stock Level',
      render: (prod) => {
        const tone: PillTone =
          prod.current_stock === 0
            ? 'rose'
            : prod.current_stock <= prod.min_stock
              ? 'amber'
              : 'emerald';
        const label =
          prod.current_stock === 0
            ? 'Sold Out (0)'
            : prod.current_stock <= prod.min_stock
              ? `Low (${prod.current_stock})`
              : `${prod.current_stock} in stock`;
        return (
          <div className="flex items-center gap-2">
            <StatusPill label={label} tone={tone} />
            <span className="text-xs text-slate-400 tabular-nums">min {prod.min_stock}</span>
          </div>
        );
      },
    },
    {
      key: 'action',
      header: 'Actions',
      align: 'right',
      render: (prod) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setAdjustTarget(prod)}
          icon={<ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Adjust Stock
        </Button>
      ),
    },
  ];

  const ledgerColumns: TableColumn<StockTransactionDto>[] = [
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (tx) => (
        <span className="font-mono text-xs text-slate-600">
          {formatAuditTimestamp(tx.created_at)}
        </span>
      ),
    },
    {
      key: 'product',
      header: 'Product',
      render: (tx) => (
        <span className="font-medium text-slate-900">
          {productMap.get(tx.product_id)?.product_name ?? tx.product_id}
        </span>
      ),
    },
    {
      key: 'transaction_type',
      header: 'Type',
      render: (tx) => (
        <StatusPill label={tx.transaction_type} tone={getTransactionTone(tx.transaction_type)} />
      ),
    },
    {
      key: 'quantity',
      header: 'Delta',
      render: (tx) => (
        <span
          className={`font-mono text-sm font-medium tabular-nums ${
            tx.quantity > 0 ? 'text-emerald-700' : 'text-rose-700'
          }`}
        >
          {tx.quantity > 0 ? `+${tx.quantity}` : tx.quantity}
        </span>
      ),
    },
    {
      key: 'notes',
      header: 'Notes',
      render: (tx) => <span className="text-slate-600">{tx.notes || '—'}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Inventory &amp; Stock Ledger
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track canteen stock levels, record restocks or wastage, and inspect audit movements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void loadProducts();
              void loadLedger();
            }}
            loading={productsLoading || ledgerLoading}
            icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => setAddOpen(true)}
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Add Product
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard
          label="Tracked SKUs"
          value={products.length}
          tone="indigo"
          loading={productsLoading}
          icon={<Boxes className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="Low Stock Alerts"
          value={lowStockCount}
          tone={lowStockCount > 0 ? 'rose' : 'emerald'}
          loading={productsLoading}
          icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="Sold Out Items"
          value={outOfStockCount}
          tone={outOfStockCount > 0 ? 'rose' : 'emerald'}
          loading={productsLoading}
          icon={<PackageX className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      {productsError && (
        <ErrorBanner
          title="Unable to Load Products"
          message={productsError}
          onRetry={() => void loadProducts()}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search by product name, SKU, or category..."
            ariaLabel="Search inventory products"
            className="w-full sm:max-w-xs"
          />
          <div className="flex flex-wrap items-center gap-3">
            <SelectFilter
              id="inv-type-filter"
              value={typeFilter}
              onChange={setTypeFilter}
              placeholder="All Product Types"
              options={[
                { value: 'PACKAGED', label: 'Packaged' },
                { value: 'BEVERAGE', label: 'Beverage' },
                { value: 'PREPARED', label: 'Prepared' },
                { value: 'RAW_MATERIAL', label: 'Raw Material' },
              ]}
            />
            <SelectFilter
              id="inv-stock-filter"
              value={stockFilter}
              onChange={setStockFilter}
              options={[
                { value: 'all', label: 'All Stock Levels' },
                { value: 'low', label: 'Low or Sold Out' },
                { value: 'out', label: 'Sold Out Only' },
              ]}
            />
          </div>
        </div>

        <DataTable
          columns={productColumns}
          rows={filteredProducts}
          rowKey={(prod) => prod.id}
          loading={productsLoading}
          emptyVariant={search || typeFilter ? 'search' : 'generic'}
          emptyTitle={products.length === 0 ? 'No inventory products yet' : 'No matching products'}
          emptyDescription={
            products.length === 0
              ? 'Create a product to start tracking opening stock and automatic menu sold-out sync.'
              : 'Adjust your search or stock filters.'
          }
        />
      </Card>

      {ledgerError && (
        <ErrorBanner
          title="Unable to Load Movement Ledger"
          message={ledgerError}
          onRetry={() => void loadLedger()}
        />
      )}

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Stock Movement Ledger</h2>
            <p className="text-xs text-slate-500">
              Chronological restocks, wastage deductions, and order stock syncs
            </p>
          </div>
          <SelectFilter
            id="ledger-product-filter"
            value={ledgerProductFilter}
            onChange={(value) => {
              setLedgerProductFilter(value);
              setLedgerPage(1);
            }}
            placeholder="All Products"
            options={products.map((prod) => ({
              value: prod.id,
              label: prod.product_name,
            }))}
          />
        </CardHeader>

        <DataTable
          columns={ledgerColumns}
          rows={ledgerData?.results ?? []}
          rowKey={(tx) => tx.id}
          loading={ledgerLoading}
          emptyVariant="audit"
          emptyTitle="No stock movements recorded"
          emptyDescription="Stock restocks, wastage logs, and order deductions will appear here."
        />

        {ledgerData && ledgerData.count > 0 && (
          <Pagination
            page={ledgerPage}
            pageSize={LEDGER_PAGE_SIZE}
            totalCount={ledgerData.count}
            onPageChange={setLedgerPage}
          />
        )}
      </Card>

      <AddProductModal
        open={addOpen}
        canteenId={canteenId}
        onClose={() => setAddOpen(false)}
        onCreated={(created) => {
          setProducts((prev) => [created, ...prev]);
          void loadLedger();
        }}
      />

      <StockAdjustModal
        open={Boolean(adjustTarget)}
        canteenId={canteenId}
        product={adjustTarget}
        onClose={() => setAdjustTarget(null)}
        onAdjusted={handleAdjusted}
      />
    </div>
  );
}
