import { Smartphone, UserPlus } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { provisionCanteenAdmin } from '../../../api/accountsApi';
import {
  Button,
  CopyableField,
  ErrorBanner,
  Modal,
  useToast,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { isValidEmail } from '../../../core/utils/validators';
import type { ProvisionCanteenAdminResponse } from '../../../types/accounts';
import type { CanteenDto } from '../../../types/canteens';

interface ProvisionCanteenAdminModalProps {
  open: boolean;
  canteens: CanteenDto[];
  defaultCanteenId?: string;
  onClose: () => void;
  onProvisioned: () => void;
}

export function ProvisionCanteenAdminModal({
  open,
  canteens,
  defaultCanteenId,
  onClose,
  onProvisioned,
}: ProvisionCanteenAdminModalProps) {
  const { pushToast } = useToast();
  const [canteenId, setCanteenId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{
    admin: ProvisionCanteenAdminResponse;
    tempPassword?: string;
    canteenName: string;
  } | null>(null);

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setCanteenId(defaultCanteenId || canteens[0]?.id || '');
      setName('');
      setEmail('');
      setPassword('');
      setError(null);
      setCreated(null);
      setSubmitting(false);
    }
    wasOpenRef.current = open;
  }, [open, defaultCanteenId, canteens]);

  const handleClose = () => {
    if (submitting) return;
    setPassword('');
    setCreated(null);
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!canteenId) {
      setError('Select a target canteen.');
      return;
    }
    if (!name.trim()) {
      setError('Admin full name is required.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password && password.length < 8) {
      setError('Optional password must be at least 8 characters if provided.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await provisionCanteenAdmin({
        canteen_id: canteenId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        ...(password ? { password } : {}),
      });
      const canteenName = canteens.find((c) => c.id === canteenId)?.name ?? 'Selected Canteen';
      const resolvedPassword = res.temporary_password ?? (password || undefined);
      setCreated({ admin: res, tempPassword: resolvedPassword, canteenName });
      pushToast(`Provisioned Canteen Admin for ${canteenName}.`, 'success');
      onProvisioned();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to provision Canteen Admin.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      disableClose={submitting}
      title={created ? 'Canteen Admin Provisioned' : 'Provision Canteen Admin'}
      description={
        created
          ? 'Share these one-time credentials securely. Password rotation is enforced on first login.'
          : 'Creates a CANTEEN_ADMIN account scoped to a single canteen for the mobile app and counter mode.'
      }
      footer={
        created ? (
          <Button type="button" variant="primary" onClick={handleClose}>
            Done
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={handleClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="provision-canteen-admin-form"
              variant="primary"
              loading={submitting}
              icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
            >
              Provision Admin
            </Button>
          </>
        )
      }
    >
      {created ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">{created.admin.name} assigned to {created.canteenName}</p>
              <p className="mt-0.5 text-emerald-800">
                Account created with <code className="font-mono">must_change_password = true</code>.
                They can sign in on the SkipTray Canteen Mobile App or Web Counter mode.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <CopyableField label="Login Email" value={created.admin.email} />
            {created.tempPassword ? (
              <CopyableField label="Temporary Password" value={created.tempPassword} />
            ) : (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                No temporary password was returned in the API response.
              </p>
            )}
          </div>
        </div>
      ) : (
        <form id="provision-canteen-admin-form" onSubmit={handleSubmit} className="space-y-4">
          {error && <ErrorBanner title="Provisioning Failed" message={error} />}

          <div>
            <label htmlFor="ca-canteen" className="block text-xs font-medium text-slate-700">
              Assigned Canteen
            </label>
            <select
              id="ca-canteen"
              value={canteenId}
              onChange={(e) => setCanteenId(e.target.value)}
              required
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
            >
              <option value="" disabled>
                Select canteen...
              </option>
              {canteens.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ca-name" className="block text-xs font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="ca-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Meera Nair"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ca-email" className="block text-xs font-medium text-slate-700">
              Work Email
            </label>
            <input
              id="ca-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="canteen.lead@university.edu"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ca-password" className="block text-xs font-medium text-slate-700">
              Password (optional)
            </label>
            <input
              id="ca-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Leave blank to generate temporary password on server"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Leave blank to issue a server-generated temporary password, or enter at least 8
              characters.
            </p>
          </div>
        </form>
      )}
    </Modal>
  );
}
