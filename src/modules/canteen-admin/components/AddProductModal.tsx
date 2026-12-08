import { useEffect, useState, type FormEvent } from 'react';
import { createInventoryProduct } from '../../../api/canteenAdminApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import type { InvProductDto, InvProductType } from '../../../types/canteenAdmin';

interface AddProductModalProps {
  open: boolean;
  canteenId: string;
  onClose: () => void;
  onCreated: (product: InvProductDto) => void;
}

const PRODUCT_TYPES: { value: InvProductType; label: string }[] = [
  { value: 'PACKAGED', label: 'Packaged Goods' },
  { value: 'BEVERAGE', label: 'Beverages' },
  { value: 'PREPARED', label: 'Prepared Batch Item' },
  { value: 'RAW_MATERIAL', label: 'Raw Material / Ingredient' },
];

export function AddProductModal({ open, canteenId, onClose, onCreated }: AddProductModalProps) {
  const { pushToast } = useToast();

  const [productName, setProductName] = useState('');
  const [productType, setProductType] = useState<InvProductType>('PACKAGED');
  const [category, setCategory] = useState('');
  const [sku, setSku] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('0');
  const [sellingPrice, setSellingPrice] = useState('');
  const [currentStock, setCurrentStock] = useState('0');
  const [minStock, setMinStock] = useState('5');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setProductName('');
    setProductType('PACKAGED');
    setCategory('');
    setSku('');
    setPurchasePrice('0');
    setSellingPrice('');
    setCurrentStock('0');
    setMinStock('5');
    setError(null);
  }, [open]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedName = productName.trim();
    const parsedSelling = Number(sellingPrice);
    const parsedPurchase = Number(purchasePrice || '0');
    const parsedStock = Number(currentStock);
    const parsedMin = Number(minStock);

    if (!trimmedName) {
      setError('Product name is required.');
      return;
    }
    if (!Number.isFinite(parsedSelling) || parsedSelling < 0) {
      setError('Selling price must be zero or greater.');
      return;
    }
    if (!Number.isFinite(parsedPurchase) || parsedPurchase < 0) {
      setError('Purchase price must be zero or greater.');
      return;
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setError('Opening stock must be a non-negative integer.');
      return;
    }
    if (!Number.isInteger(parsedMin) || parsedMin < 0) {
      setError('Minimum stock threshold must be a non-negative integer.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createInventoryProduct(canteenId, {
        product_name: trimmedName,
        product_type: productType,
        category: category.trim() || null,
        sku: sku.trim() || null,
        purchase_price: parsedPurchase,
        selling_price: parsedSelling,
        current_stock: parsedStock,
        min_stock: parsedMin,
      });
      pushToast(`Added inventory product "${created.product_name}".`, 'success');
      onCreated(created);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create inventory product.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Add Inventory Product"
      description="Track stock levels, reorder alerts, and ledger movements."
      onClose={onClose}
      disableClose={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="add-product-form" loading={submitting}>
            Create Product
          </Button>
        </>
      }
    >
      <form id="add-product-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner title="Cannot Create Product" message={error} />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="inv-prod-name" className="block text-xs font-medium text-slate-700">
              Product Name
            </label>
            <input
              id="inv-prod-name"
              type="text"
              required
              maxLength={120}
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g. Cold Coffee Tetra 250ml"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="inv-prod-type" className="block text-xs font-medium text-slate-700">
              Product Type
            </label>
            <select
              id="inv-prod-type"
              value={productType}
              onChange={(e) => setProductType(e.target.value as InvProductType)}
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              {PRODUCT_TYPES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="inv-prod-category" className="block text-xs font-medium text-slate-700">
              Category <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="inv-prod-category"
              type="text"
              maxLength={80}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Beverages"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="inv-prod-sku" className="block text-xs font-medium text-slate-700">
              SKU <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="inv-prod-sku"
              type="text"
              maxLength={60}
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="e.g. BEV-CC-250"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="inv-prod-purchase" className="block text-xs font-medium text-slate-700">
              Purchase Cost (INR)
            </label>
            <input
              id="inv-prod-purchase"
              type="number"
              min="0"
              step="0.01"
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="inv-prod-selling" className="block text-xs font-medium text-slate-700">
              Selling Price (INR)
            </label>
            <input
              id="inv-prod-selling"
              type="number"
              required
              min="0"
              step="0.01"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              placeholder="40"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="inv-prod-stock" className="block text-xs font-medium text-slate-700">
              Opening Stock
            </label>
            <input
              id="inv-prod-stock"
              type="number"
              required
              min={0}
              step={1}
              value={currentStock}
              onChange={(e) => setCurrentStock(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="inv-prod-min" className="block text-xs font-medium text-slate-700">
              Low-Stock Alert Threshold
            </label>
            <input
              id="inv-prod-min"
              type="number"
              required
              min={0}
              step={1}
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
