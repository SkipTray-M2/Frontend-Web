import { useEffect, useState, type FormEvent } from 'react';
import { createCanteenMenuItem, updateCanteenMenuItem } from '../../../api/canteensApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import type { InvProductDto } from '../../../types/canteenAdmin';
import type { MenuItemDto, VegNonVeg } from '../../../types/canteens';
import {
  buildMenuItemPayload,
  MENU_SHORT_DESCRIPTION_MAX_LENGTH,
  resolveVegType,
  validateShortDescription,
} from '../utils';

interface MenuItemModalProps {
  open: boolean;
  canteenId: string;
  item: MenuItemDto | null;
  inventoryProducts: InvProductDto[];
  existingCategories: string[];
  onClose: () => void;
  onSaved: (saved: MenuItemDto, isEdit: boolean) => void;
}

const DEFAULT_CATEGORIES = ['Meals', 'South Indian', 'North Indian', 'Snacks', 'Beverages', 'Combos'];

export function MenuItemModal({
  open,
  canteenId,
  item,
  inventoryProducts,
  existingCategories,
  onClose,
  onSaved,
}: MenuItemModalProps) {
  const { pushToast } = useToast();
  const isEdit = Boolean(item);

  const [name, setName] = useState(item?.name ?? '');
  const [category, setCategory] = useState(item?.category ?? '');
  const [price, setPrice] = useState(item ? String(item.price) : '');
  const [vegNonVeg, setVegNonVeg] = useState<VegNonVeg>(item ? resolveVegType(item) : 'VEG');
  const [prepTime, setPrepTime] = useState(item ? String(item.prep_time_minutes ?? 15) : '15');
  const [gstRate, setGstRate] = useState(
    item?.gst_rate_percent !== undefined && item?.gst_rate_percent !== null
      ? String(item.gst_rate_percent)
      : '',
  );
  const [hsnCode, setHsnCode] = useState(item?.hsn_code ?? '');
  const [invProductId, setInvProductId] = useState(item?.inv_product_id ?? '');
  const [shortDescription, setShortDescription] = useState(
    item
      ? item.short_description !== undefined
        ? (item.short_description ?? '')
        : (item.description ?? '')
      : '',
  );
  const [isSoldOut, setIsSoldOut] = useState(Boolean(item?.is_sold_out));

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (item) {
      setName(item.name);
      setCategory(item.category);
      setPrice(String(item.price));
      setVegNonVeg(resolveVegType(item));
      setPrepTime(String(item.prep_time_minutes ?? 15));
      setGstRate(
        item.gst_rate_percent !== undefined && item.gst_rate_percent !== null
          ? String(item.gst_rate_percent)
          : '',
      );
      setHsnCode(item.hsn_code ?? '');
      setInvProductId(item.inv_product_id ?? '');
      setShortDescription(
        item.short_description !== undefined
          ? (item.short_description ?? '')
          : (item.description ?? ''),
      );
      setIsSoldOut(Boolean(item.is_sold_out));
    } else {
      setName('');
      setCategory('');
      setPrice('');
      setVegNonVeg('VEG');
      setPrepTime('15');
      setGstRate('');
      setHsnCode('');
      setInvProductId('');
      setShortDescription('');
      setIsSoldOut(false);
    }
  }, [open, item]);

  const categorySuggestions = Array.from(
    new Set([...existingCategories, ...DEFAULT_CATEGORIES]),
  ).sort();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedCategory = category.trim();
    const parsedPrice = Number(price);
    const parsedPrep = Number(prepTime);
    const parsedGst = gstRate.trim() === '' ? null : Number(gstRate);

    if (!trimmedName) {
      setError('Item name is required.');
      return;
    }
    if (!trimmedCategory) {
      setError('Category is required.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setError('Price must be greater than zero.');
      return;
    }
    if (!Number.isInteger(parsedPrep) || parsedPrep < 1 || parsedPrep > 120) {
      setError('Prep time must be a whole number between 1 and 120 minutes.');
      return;
    }
    if (parsedGst !== null && (!Number.isFinite(parsedGst) || parsedGst < 0 || parsedGst > 28)) {
      setError('Item GST rate override must be between 0% and 28%.');
      return;
    }

    const shortDescError = validateShortDescription(shortDescription);
    if (shortDescError) {
      setError(shortDescError);
      return;
    }

    const payload = buildMenuItemPayload({
      name: trimmedName,
      category: trimmedCategory,
      price: parsedPrice,
      vegNonVeg,
      prepTimeMinutes: parsedPrep,
      gstRatePercent: parsedGst,
      hsnCode,
      invProductId,
      isSoldOut,
      shortDescription,
      existingItem: item,
    });

    setSubmitting(true);
    try {
      const saved = item
        ? await updateCanteenMenuItem(canteenId, item.id, payload)
        : await createCanteenMenuItem(canteenId, payload);
      pushToast(
        item ? `Updated "${saved.name}".` : `Added "${saved.name}" to the menu.`,
        'success',
      );
      onSaved(saved, Boolean(item));
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save menu item.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={isEdit ? 'Edit Menu Item' : 'Add Menu Item'}
      description={
        isEdit
          ? 'Update pricing, preparation time, dietary label, or stock link.'
          : 'Create a new dish or packaged item on your live canteen menu.'
      }
      onClose={onClose}
      disableClose={submitting}
      maxWidthClass="max-w-xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="menu-item-form" loading={submitting}>
            {isEdit ? 'Save Changes' : 'Create Item'}
          </Button>
        </>
      }
    >
      <form id="menu-item-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner title="Cannot Save Menu Item" message={error} />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="menu-item-name" className="block text-xs font-medium text-slate-700">
              Item Name
            </label>
            <input
              id="menu-item-name"
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Masala Dosa"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="menu-item-category" className="block text-xs font-medium text-slate-700">
              Category
            </label>
            <input
              id="menu-item-category"
              type="text"
              required
              maxLength={80}
              list="canteen-menu-categories"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. South Indian"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            <datalist id="canteen-menu-categories">
              {categorySuggestions.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="menu-item-dietary" className="block text-xs font-medium text-slate-700">
              Dietary Classification
            </label>
            <select
              id="menu-item-dietary"
              value={vegNonVeg}
              onChange={(e) => setVegNonVeg(e.target.value as VegNonVeg)}
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              <option value="VEG">Vegetarian (VEG)</option>
              <option value="EGG">Contains Egg (EGG)</option>
              <option value="NON_VEG">Non-Vegetarian (NON_VEG)</option>
            </select>
          </div>

          <div>
            <label htmlFor="menu-item-price" className="block text-xs font-medium text-slate-700">
              Price (INR)
            </label>
            <input
              id="menu-item-price"
              type="number"
              required
              min="1"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="60"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="menu-item-prep" className="block text-xs font-medium text-slate-700">
              Prep Time (minutes)
            </label>
            <input
              id="menu-item-prep"
              type="number"
              required
              min={1}
              max={120}
              step={1}
              value={prepTime}
              onChange={(e) => setPrepTime(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="menu-item-gst" className="block text-xs font-medium text-slate-700">
              GST Override % <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="menu-item-gst"
              type="number"
              min={0}
              max={28}
              step="0.01"
              value={gstRate}
              onChange={(e) => setGstRate(e.target.value)}
              placeholder="Uses canteen GST"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="menu-item-hsn" className="block text-xs font-medium text-slate-700">
              HSN Code <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="menu-item-hsn"
              type="text"
              maxLength={16}
              value={hsnCode}
              onChange={(e) => setHsnCode(e.target.value)}
              placeholder="e.g. 2106"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="menu-item-inv" className="block text-xs font-medium text-slate-700">
              Linked Inventory Product <span className="font-normal text-slate-400">(auto-syncs sold-out)</span>
            </label>
            <select
              id="menu-item-inv"
              value={invProductId}
              onChange={(e) => setInvProductId(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              <option value="">None (manual availability only)</option>
              {inventoryProducts.map((prod) => (
                <option key={prod.id} value={prod.id}>
                  {prod.product_name} (Stock: {prod.current_stock})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="menu-item-short-description"
              className="block text-xs font-medium text-slate-700"
            >
              Short Description <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="menu-item-short-description"
              rows={2}
              maxLength={MENU_SHORT_DESCRIPTION_MAX_LENGTH}
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Enter a short description for this menu item..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={isSoldOut}
            onChange={(e) => setIsSoldOut(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Mark item as currently sold out</span>
        </label>
      </form>
    </Modal>
  );
}
