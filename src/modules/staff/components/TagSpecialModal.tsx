import { Sparkles } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { updateMenuItemSpecial } from '../../../api/canteensApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import type { MenuItemDto } from '../../../types/canteens';

const QUICK_TAGS = ["Today's Special", "Chef's Pick", 'Fresh Batch'] as const;

interface TagSpecialModalProps {
  item: MenuItemDto | null;
  onClose: () => void;
  onUpdated: (updated: MenuItemDto) => void;
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function TagSpecialModal({ item, onClose, onUpdated }: TagSpecialModalProps) {
  const { pushToast } = useToast();
  const [isSpecial, setIsSpecial] = useState(true);
  const [specialTag, setSpecialTag] = useState("Today's Special");
  const [expiresAt, setExpiresAt] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setIsSpecial(true);
      setSpecialTag(item.special_tag ?? "Today's Special");
      setExpiresAt(toDatetimeLocalValue(item.special_expires_at));
      setError(null);
      setSubmitting(false);
    }
  }, [item]);

  if (!item) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedTag = specialTag.trim();
    if (isSpecial && !trimmedTag) {
      setError('Enter a special tag label (max 32 characters).');
      return;
    }
    if (trimmedTag.length > 32) {
      setError('Special tag must be 32 characters or fewer.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await updateMenuItemSpecial(item.id, {
        is_special: isSpecial,
        special_tag: isSpecial ? trimmedTag : null,
        special_expires_at:
          isSpecial && expiresAt ? new Date(expiresAt).toISOString() : null,
      });
      pushToast(
        isSpecial
          ? `"${item.name}" tagged as "${trimmedTag}".`
          : `Removed special tag from "${item.name}".`,
        'success',
      );
      onUpdated(updated);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update special status.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      disableClose={submitting}
      title="Tag Daily Special"
      description={`Configure special highlight for ${item.name}.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="tag-special-form"
            variant="primary"
            loading={submitting}
            icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
          >
            Save Special
          </Button>
        </>
      }
    >
      <form id="tag-special-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner title="Update Failed" message={error} />}

        <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-800">
          <input
            type="checkbox"
            checked={isSpecial}
            onChange={(e) => setIsSpecial(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-[var(--color-primary)]"
          />
          <span className="font-medium">Feature as a Canteen Special</span>
        </label>

        {isSpecial && (
          <>
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="special-tag" className="block text-xs font-medium text-slate-700">
                  Special Tag Label
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {specialTag.length}/32
                </span>
              </div>
              <input
                id="special-tag"
                type="text"
                maxLength={32}
                required
                value={specialTag}
                onChange={(e) => setSpecialTag(e.target.value)}
                placeholder="Today's Special"
                className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_TAGS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSpecialTag(preset)}
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${
                      specialTag === preset
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="special-expires"
                className="block text-xs font-medium text-slate-700"
              >
                Auto-Expire At (Optional)
              </label>
              <input
                id="special-expires"
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
              />
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}
