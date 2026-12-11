import { useEffect, useState, type FormEvent } from 'react';
import { recordStockMovement } from '../../../api/canteenAdminApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import type { InvProductDto, StockMovementResponse } from '../../../types/canteenAdmin';

type MovementAction = 'IN' | 'WASTE' | 'OUT' | 'ADJUSTMENT';

interface StockAdjustModalProps {
  open: boolean;
  canteenId: string;
  product: InvProductDto | null;
  onClose: () => void;
  onAdjusted: (result: StockMovementResponse) => void;
}

export function StockAdjustModal({
  open,
  canteenId,
  product,
  onClose,
  onAdjusted,
}: StockAdjustModalProps) {
  const { pushToast } = useToast();

  const [movementType, setMovementType] = useState<MovementAction>('IN');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMovementType('IN');
    setQuantity('');
    setNotes('');
    setError(null);
  }, [open, product?.id]);

  if (!product) return null;

  const parsedQty = Number(quantity);
  const isQtyInt = quantity.trim() !== '' && Number.isInteger(parsedQty) && parsedQty !== 0;

  let projectedStock: number | null = null;
  if (isQtyInt) {
    if (movementType === 'IN') {
      projectedStock = product.current_stock + Math.abs(parsedQty);
    } else if (movementType === 'WASTE' || movementType === 'OUT') {
      projectedStock = product.current_stock - Math.abs(parsedQty);
    } else {
      projectedStock = product.current_stock + parsedQty;
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!isQtyInt) {
      setError('Quantity must be a non-zero whole number.');
      return;
    }
    if (movementType !== 'ADJUSTMENT' && parsedQty < 0) {
      setError('Enter a positive quantity for restock, wastage, or stock-out movements.');
      return;
    }
    if (projectedStock !== null && projectedStock < 0) {
      setError('Adjustment would reduce stock below zero.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await recordStockMovement(canteenId, {
        product_id: product.id,
        transaction_type: movementType,
        quantity: parsedQty,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      pushToast(
        `Updated "${result.product.product_name}" stock to ${result.product.current_stock}.`,
        'success',
      );
      onAdjusted(result);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to record stock movement.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Adjust Inventory Stock"
      description={`${product.product_name} · Current stock: ${product.current_stock}`}
      onClose={onClose}
      disableClose={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="stock-adjust-form" loading={submitting}>
            Apply Movement
          </Button>
        </>
      }
    >
      <form id="stock-adjust-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner title="Stock Movement Failed" message={error} />}

        <div>
          <label htmlFor="stock-move-type" className="block text-xs font-medium text-slate-700">
            Movement Type
          </label>
          <select
            id="stock-move-type"
            value={movementType}
            onChange={(e) => setMovementType(e.target.value as MovementAction)}
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            <option value="IN">Restock (+ Stock In)</option>
            <option value="WASTE">Wastage / Spoilage (- Deduct)</option>
            <option value="OUT">Manual Stock Out (- Deduct)</option>
            <option value="ADJUSTMENT">Direct Audit Adjustment (+/- Signed Delta)</option>
          </select>
        </div>

        <div>
          <label htmlFor="stock-move-qty" className="block text-xs font-medium text-slate-700">
            {movementType === 'ADJUSTMENT' ? 'Quantity Delta (e.g. +5 or -3)' : 'Quantity'}
          </label>
          <input
            id="stock-move-qty"
            type="number"
            required
            step={1}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder={movementType === 'ADJUSTMENT' ? '-2 or 10' : '10'}
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
          {projectedStock !== null && (
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              Projected stock after movement:{' '}
              <strong className={projectedStock < 0 ? 'text-rose-600' : 'text-slate-900'}>
                {projectedStock}
              </strong>
              {projectedStock === 0 && ' (linked menu items will be marked sold out)'}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="stock-move-notes" className="block text-xs font-medium text-slate-700">
            Reason / Notes <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="stock-move-notes"
            type="text"
            maxLength={200}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Morning vendor delivery or end-of-day spoilage"
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>
      </form>
    </Modal>
  );
}
