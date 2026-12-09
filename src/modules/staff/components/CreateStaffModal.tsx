import { CheckCircle2, UserPlus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { provisionStaff } from '../../../api/accountsApi';
import {
  Button,
  CopyableField,
  ErrorBanner,
  Modal,
  useToast,
} from '../../../components/ui';
import { AppApiError, getErrorMessage } from '../../../core/api';
import { useAuth } from '../../../core/auth';
import { isValidEmail } from '../../../core/utils/validators';
import type { ProvisionStaffResponse } from '../../../types/accounts';

interface CreateStaffModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (staff: ProvisionStaffResponse) => void;
}

export function CreateStaffModal({ open, onClose, onCreated }: CreateStaffModalProps) {
  const { profile } = useAuth();
  const { pushToast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [created, setCreated] = useState<{
    staff: ProvisionStaffResponse;
    issuedPassword?: string;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setName('');
      setEmail('');
      setPassword('');
      setError(null);
      setEmailError(null);
      setCreated(null);
      setSubmitting(false);
    }
  }, [open]);

  const handleClose = () => {
    if (submitting) return;
    setPassword('');
    setCreated(null);
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setEmailError(null);

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    if (!trimmedName) {
      setError('Staff full name is required.');
      return;
    }
    if (!isValidEmail(normalizedEmail)) {
      setEmailError('Enter a valid email address.');
      return;
    }
    if (password && password.length < 8) {
      setError('Optional password must be at least 8 characters if provided.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await provisionStaff({
        name: trimmedName,
        email: normalizedEmail,
        ...(password ? { password } : {}),
        ...(profile?.canteen_id ? { canteen_id: profile.canteen_id } : {}),
      });
      setCreated({
        staff: res,
        issuedPassword: res.temporary_password ?? (password || undefined),
      });
      pushToast(`Staff login created for ${res.name}.`, 'success');
      onCreated(res);
    } catch (err) {
      if (err instanceof AppApiError && err.code === 'EMAIL_EXISTS') {
        setEmailError(err.message);
      } else {
        setError(getErrorMessage(err, 'Failed to create staff login.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      disableClose={submitting}
      title={created ? 'Staff Login Created' : 'Create Staff Login'}
      description={
        created
          ? 'Share these credentials securely. Password rotation is enforced on first login.'
          : 'Provision a STAFF account scoped to your assigned canteen for Kitchen & Counter access.'
      }
      footer={
        created ? (
          <Button variant="primary" onClick={handleClose}>
            Done
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={handleClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-staff-form"
              variant="primary"
              loading={submitting}
              icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
            >
              Create Staff Login
            </Button>
          </>
        )
      }
    >
      {created ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">{created.staff.name} (STAFF)</p>
              <p className="mt-0.5 text-emerald-800">
                Created with <code className="font-mono">must_change_password = true</code>. They
                can sign in at <code className="font-mono">/login</code>.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <CopyableField label="Login Email" value={created.staff.email} />
            {created.issuedPassword ? (
              <CopyableField label="Temporary Password" value={created.issuedPassword} />
            ) : (
              <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                Temporary password was issued on the server.
              </p>
            )}
          </div>
        </div>
      ) : (
        <form id="create-staff-form" onSubmit={handleSubmit} className="space-y-4">
          {error && <ErrorBanner title="Cannot Create Staff Login" message={error} />}

          <div>
            <label htmlFor="staff-name" className="block text-xs font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="staff-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Karthik S"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="staff-email" className="block text-xs font-medium text-slate-700">
              Staff Email
            </label>
            <input
              id="staff-email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailError(null);
              }}
              placeholder="staff.counter@university.edu"
              className={`mt-1.5 h-9 w-full rounded-lg border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none ${
                emailError
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-[var(--color-primary)] focus:ring-[var(--color-primary-soft)]'
              }`}
            />
            {emailError && <p className="mt-1 text-xs text-rose-600">{emailError}</p>}
          </div>

          <div>
            <label htmlFor="staff-password" className="block text-xs font-medium text-slate-700">
              Password (optional)
            </label>
            <input
              id="staff-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Leave blank for server-generated temporary password"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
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
