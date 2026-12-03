import { Store } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { createCanteen } from '../../../api/canteensApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import type { CanteenDto } from '../../../types/canteens';

interface AddCanteenModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (canteen: CanteenDto) => void;
}

export function AddCanteenModal({ open, onClose, onCreated }: AddCanteenModalProps) {
  const { pushToast } = useToast();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setName('');
      setCode('');
      setIsActive(true);
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedCode = code.trim().toUpperCase();
    if (!trimmedName) {
      setError('Canteen name is required.');
      return;
    }
    if (!/^[A-Z0-9-]{2,16}$/.test(trimmedCode)) {
      setError('Canteen code must be 2-16 uppercase letters, numbers, or hyphens (e.g. MB-01).');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createCanteen({
        name: trimmedName,
        code: trimmedCode,
        is_active: isActive,
      });
      pushToast(`Canteen "${created.name}" created.`, 'success');
      onCreated(created);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create canteen.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      disableClose={submitting}
      title="Add Campus Canteen"
      description="Create a new food outlet or dining counter under your university."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="add-canteen-form"
            variant="primary"
            loading={submitting}
            icon={<Store className="h-4 w-4" aria-hidden="true" />}
          >
            Create Canteen
          </Button>
        </>
      }
    >
      <form id="add-canteen-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner title="Cannot Create Canteen" message={error} />}

        <div>
          <label htmlFor="canteen-name" className="block text-xs font-medium text-slate-700">
            Canteen Name
          </label>
          <input
            id="canteen-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Main Mess Hall"
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="canteen-code" className="block text-xs font-medium text-slate-700">
            Canteen Code
          </label>
          <input
            id="canteen-code"
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="MMH-01"
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 uppercase placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Unique short identifier (2–16 chars, e.g. NB-01, FC-MAIN).
          </p>
        </div>

        <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-[var(--color-primary)]"
          />
          <span>Active and accepting campus orders</span>
        </label>
      </form>
    </Modal>
  );
}
