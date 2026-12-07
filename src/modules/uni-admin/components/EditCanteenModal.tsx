import { Save } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { updateCanteen } from '../../../api/canteensApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import type { CanteenDto } from '../../../types/canteens';

interface EditCanteenModalProps {
  canteen: CanteenDto | null;
  onClose: () => void;
  onUpdated: (updated: CanteenDto) => void;
}

export function EditCanteenModal({ canteen, onClose, onUpdated }: EditCanteenModalProps) {
  const { pushToast } = useToast();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canteen) return;
    setName(canteen.name);
    setCode(canteen.code);
    setIsActive(canteen.is_active);
    setError(null);
    setSubmitting(false);
  }, [canteen]);

  if (!canteen) return null;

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
      const updated = await updateCanteen(canteen.id, {
        name: trimmedName,
        code: trimmedCode,
        is_active: isActive,
      });
      pushToast(`Updated "${updated.name}".`, 'success');
      onUpdated(updated);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update canteen.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(canteen)}
      onClose={onClose}
      disableClose={submitting}
      title="Edit Canteen"
      description={`Update details and operational status for ${canteen.name}.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="edit-canteen-form"
            variant="primary"
            loading={submitting}
            icon={<Save className="h-4 w-4" aria-hidden="true" />}
          >
            Save Changes
          </Button>
        </>
      }
    >
      <form id="edit-canteen-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner title="Cannot Update Canteen" message={error} />}

        <div>
          <label htmlFor="edit-canteen-name" className="block text-xs font-medium text-slate-700">
            Canteen Name
          </label>
          <input
            id="edit-canteen-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="edit-canteen-code" className="block text-xs font-medium text-slate-700">
            Canteen Code
          </label>
          <input
            id="edit-canteen-code"
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 uppercase focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
          />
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
