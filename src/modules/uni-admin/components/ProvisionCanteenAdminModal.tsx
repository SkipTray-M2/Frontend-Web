import { CheckCircle2, KeyRound, Smartphone } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { provisionCanteenAdmin } from '../../../api/accountsApi';
import {
  Button,
  CopyableField,
  ErrorBanner,
  Modal,
  SelectFilter,
  useToast,
} from '../../../components/ui';
import { AppApiError, getErrorMessage } from '../../../core/api';
import { generateTempPassword } from '../../../core/utils/formatters';
import { isValidEmail } from '../../../core/utils/validators';
import type { CanteenDto } from '../../../types/canteens';

interface ProvisionCanteenAdminModalProps {
  open: boolean;
  canteens: CanteenDto[];
  initialCanteenId?: string;
  onClose: () => void;
  onProvisioned: () => void;
}

export function ProvisionCanteenAdminModal({
  open,
  canteens,
  initialCanteenId,
  onClose,
  onProvisioned,
}: ProvisionCanteenAdminModalProps) {
  const { pushToast } = useToast();
  const [canteenId, setCanteenId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [credentialView, setCredentialView] = useState<{
    canteenName: string;
    adminName: string;
    email: string;
    password: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const defaultCanteen =
      canteens.find((c) => c.id === initialCanteenId) ??
      canteens.find((c) => c.is_active) ??
      canteens[0];
    setCanteenId(defaultCanteen?.id ?? '');
    setName('');
    setEmail('');
    setPassword('');
    setSubmitting(false);
    setFormError(null);
    setEmailError(null);
    setCredentialView(null);
  }, [open, canteens, initialCanteenId]);

  const handleClose = () => {
    if (submitting) return;
    setPassword('');
    setCredentialView(null);
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setEmailError(null);

    const selectedCanteen = canteens.find((c) => c.id === canteenId);
    if (!selectedCanteen) {
      setFormError('Select a target canteen.');
      return;
    }
    if (!name.trim()) {
      setFormError('Admin full name is required.');
      return;
    }
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setFormError('Temporary password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await provisionCanteenAdmin({
        canteen_id: selectedCanteen.id,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });

      setCredentialView({
        canteenName: selectedCanteen.name,
        adminName: res.name,
        email: res.email,
        password,
      });
      pushToast(`Provisioned ${res.name} for ${selectedCanteen.name}.`, 'success');
      onProvisioned();
    } catch (err) {
      if (err instanceof AppApiError && err.code === 'EMAIL_EXISTS') {
        setEmailError(err.message);
      } else {
        setFormError(getErrorMessage(err, 'Failed to provision Canteen Admin.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={credentialView ? 'Canteen Admin Credentials' : 'Provision Canteen Admin'}
      description={
        credentialView
          ? 'Share these one-time credentials securely with the canteen operator.'
          : 'Create a CANTEEN_ADMIN account assigned to a campus canteen.'
      }
      onClose={handleClose}
      disableClose={submitting}
      footer={
        credentialView ? (
          <Button variant="primary" onClick={handleClose}>
            Done
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={handleClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" form="provision-canteen-admin-form" loading={submitting}>
              Provision Admin
            </Button>
          </>
        )
      }
    >
      {credentialView ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-medium">Canteen Admin Provisioned</p>
              <p className="mt-0.5 text-xs text-emerald-800">
                <strong>{credentialView.adminName}</strong> is assigned to{' '}
                <strong>{credentialView.canteenName}</strong> with{' '}
                <code className="font-mono">must_change_password = true</code>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <Smartphone className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            <span>
              Canteen Admins sign in on the <strong>SkipTray React Native Mobile App</strong>.
            </span>
          </div>

          <div className="space-y-3">
            <CopyableField label="Assigned Canteen" value={credentialView.canteenName} />
            <CopyableField label="Email Address" value={credentialView.email} />
            <CopyableField label="Temporary Password" value={credentialView.password} />
          </div>
        </div>
      ) : (
        <form id="provision-canteen-admin-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && <ErrorBanner message={formError} />}

          <SelectFilter
            id="provision-canteen-select"
            label="Target Canteen"
            value={canteenId}
            onChange={setCanteenId}
            placeholder="Select a canteen"
            options={canteens.map((c) => ({
              value: c.id,
              label: `${c.name} (${c.code})${c.canteen_admin ? ` — Current: ${c.canteen_admin.name}` : ''}`,
            }))}
          />

          <div>
            <label
              htmlFor="canteen-admin-name"
              className="block text-xs font-medium text-slate-700"
            >
              Full Name
            </label>
            <input
              id="canteen-admin-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Meera Nair"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="canteen-admin-email"
              className="block text-xs font-medium text-slate-700"
            >
              Email Address
            </label>
            <input
              id="canteen-admin-email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailError(null);
              }}
              placeholder="canteen.admin@university.edu"
              className={`mt-1.5 h-9 w-full rounded-lg border px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                emailError
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
              }`}
            />
            {emailError && <p className="mt-1 text-xs text-rose-600">{emailError}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="canteen-admin-pw"
                className="block text-xs font-medium text-slate-700"
              >
                Temporary Password
              </label>
              <button
                type="button"
                onClick={() => setPassword(generateTempPassword())}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--tenant-primary-text,#4f46e5)] hover:opacity-80"
              >
                <KeyRound className="h-3 w-3" aria-hidden="true" />
                Generate Password
              </button>
            </div>
            <input
              id="canteen-admin-pw"
              type="text"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </form>
      )}
    </Modal>
  );
}
