import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from './Button';
import { ErrorBanner } from './ErrorBanner';
import { Modal } from './Modal';

interface ConfirmSlugDeleteModalProps {
  open: boolean;
  title: string;
  targetName: string;
  expectedSlug: string;
  warningItems: string[];
  loading?: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmSlugDeleteModal({
  open,
  title,
  targetName,
  expectedSlug,
  warningItems,
  loading = false,
  errorMessage = null,
  onClose,
  onConfirm,
}: ConfirmSlugDeleteModalProps) {
  const [typedSlug, setTypedSlug] = useState('');

  useEffect(() => {
    if (open) {
      setTypedSlug('');
    }
  }, [open, expectedSlug]);

  const isMatched = typedSlug.trim() === expectedSlug;

  return (
    <Modal
      open={open}
      title={title}
      description={`Permanent cascade deletion for ${targetName}`}
      onClose={onClose}
      disableClose={loading}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={onConfirm}
            disabled={!isMatched}
            loading={loading}
          >
            Delete Permanently
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <div>
              <p className="font-medium">This action cannot be undone.</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-rose-800">
                {warningItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {errorMessage && <ErrorBanner title="Deletion Blocked" message={errorMessage} />}

        <div>
          <label htmlFor="confirm-slug-input" className="block text-xs font-medium text-slate-700">
            Type <span className="font-mono font-semibold text-slate-900">{expectedSlug}</span> to
            confirm deletion
          </label>
          <input
            id="confirm-slug-input"
            type="text"
            value={typedSlug}
            onChange={(e) => setTypedSlug(e.target.value)}
            placeholder={expectedSlug}
            autoComplete="off"
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 focus:outline-none"
          />
        </div>
      </div>
    </Modal>
  );
}
