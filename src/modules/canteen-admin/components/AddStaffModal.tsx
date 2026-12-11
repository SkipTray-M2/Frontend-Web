import { RefreshCw } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { provisionCanteenStaff } from '../../../api/canteenAdminApi';
import { Button, CopyableField, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { useTenant } from '../../../core/tenant';
import { formatTenantUrl, generateTempPassword } from '../../../core/utils/formatters';
import { isValidEmail } from '../../../core/utils/validators';
import type { CanteenStaffDto } from '../../../types/canteenAdmin';

interface AddStaffModalProps {
  open: boolean;
  onClose: () => void;
  onProvisioned: (staff: CanteenStaffDto) => void;
}

interface ProvisionedCredentials {
  name: string;
  email: string;
  password: string;
}

export function AddStaffModal({ open, onClose, onProvisioned }: AddStaffModalProps) {
  const { tenantSlug } = useTenant();
  const { pushToast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<ProvisionedCredentials | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setEmail('');
    setIdNumber('');
    setPassword(generateTempPassword(12));
    setError(null);
    setCredentials(null);
  }, [open]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      setError('Full name is required.');
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Temporary password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await provisionCanteenStaff({
        name: trimmedName,
        email: trimmedEmail,
        password,
        ...(idNumber.trim() ? { id_number: idNumber.trim() } : {}),
      });
      setCredentials({
        name: created.name,
        email: created.email || trimmedEmail,
        password,
      });
      onProvisioned(created);
      pushToast(`Staff account created for ${created.name}.`, 'success');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create canteen staff account.'));
    } finally {
      setSubmitting(false);
    }
  };

  const loginUrl = `${formatTenantUrl(tenantSlug)}/login`;

  return (
    <Modal
      open={open}
      title={credentials ? 'Staff Account Created' : 'Add Kitchen / Counter Staff'}
      description={
        credentials
          ? 'Share these credentials with the staff member. They will be prompted to set a personal password on first sign-in.'
          : 'Provision a Web Counter operator assigned to your canteen.'
      }
      onClose={onClose}
      disableClose={submitting}
      footer={
        credentials ? (
          <Button onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" form="add-staff-form" loading={submitting}>
              Create Staff Account
            </Button>
          </>
        )
      }
    >
      {credentials ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
            Account ready for <strong>{credentials.name}</strong>. Copy the temporary password now;
            it is not retrievable after closing this dialog.
          </div>
          <CopyableField label="Staff Portal Login URL" value={loginUrl} monospace />
          <CopyableField label="Login Email" value={credentials.email} monospace />
          <CopyableField label="Temporary Password" value={credentials.password} monospace />
        </div>
      ) : (
        <form id="add-staff-form" onSubmit={handleSubmit} className="space-y-4">
          {error && <ErrorBanner title="Cannot Create Staff Account" message={error} />}

          <div>
            <label htmlFor="staff-name" className="block text-xs font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="staff-name"
              type="text"
              required
              maxLength={150}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ramesh Kumar"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="staff-email" className="block text-xs font-medium text-slate-700">
              Email Address
            </label>
            <input
              id="staff-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="counter1@campus.edu"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="staff-id-number" className="block text-xs font-medium text-slate-700">
              Employee / Badge ID <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="staff-id-number"
              type="text"
              maxLength={40}
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              placeholder="e.g. STF-104"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="staff-password" className="block text-xs font-medium text-slate-700">
                Temporary Password <span className="font-normal text-slate-400">(min 8 chars)</span>
              </label>
              <button
                type="button"
                onClick={() => setPassword(generateTempPassword(12))}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Regenerate
              </button>
            </div>
            <input
              id="staff-password"
              type="text"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </form>
      )}
    </Modal>
  );
}
