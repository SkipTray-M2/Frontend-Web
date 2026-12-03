import { useEffect, useState, type FormEvent } from 'react';
import { createCanteen } from '../../../api/canteensApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { AppApiError, getErrorMessage } from '../../../core/api';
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
  const [codeError, setCodeError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setCode('');
    setIsActive(true);
    setSubmitting(false);
    setError(null);
    setCodeError(null);
  }, [open]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setCodeError(null);

    const trimmedName = name.trim();
    const normalizedCode = code.trim().toUpperCase();

    if (!trimmedName) {
      setError('Canteen name is required.');
      return;
    }
    if (!/^[A-Z0-9][A-Z0-9-]{1,18}[A-Z0-9]$/.test(normalizedCode)) {
      setCodeError('Code must be 3–20 uppercase letters, digits, or hyphens (e.g. MMH-01).');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createCanteen({
        name: trimmedName,
        code: normalizedCode,
        is_active: isActive,
      });
      pushToast(`Canteen "${created.name}" (${created.code}) created.`, 'success');
      onCreated(created);
      onClose();
    } catch (err) {
      if (err instanceof AppApiError && err.code === 'CODE_EXISTS') {
        setCodeError(err.message);
      } else {
        setError(getErrorMessage(err, 'Failed to create canteen.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Add Campus Canteen"
      description="Register a new canteen outlet under your university."
      onClose={onClose}
      disableClose={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="add-canteen-form" loading={submitting}>
            Create Canteen
          </Button>
        </>
      }
    >
      <form id="add-canteen-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner message={error} />}

        <div>
          <label htmlFor="canteen-name-input" className="block text-xs font-medium text-slate-700">
            Canteen Name
          </label>
          <input
            id="canteen-name-input"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Main Mess Hall"
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="canteen-code-input" className="block text-xs font-medium text-slate-700">
            Canteen Code
          </label>
          <input
            id="canteen-code-input"
            type="text"
            required
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setCodeError(null);
            }}
            placeholder="MMH-01"
            className={`mt-1.5 h-9 w-full rounded-lg border px-3 font-mono text-sm text-slate-900 focus:ring-2 focus:outline-none ${
              codeError
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
            }`}
          />
          {codeError && <p className="mt-1 text-xs text-rose-600">{codeError}</p>}
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Activate canteen immediately for ordering</span>
        </label>
      </form>
    </Modal>
  );
}
