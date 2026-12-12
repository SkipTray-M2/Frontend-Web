import { CheckCircle2, UserPlus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { createCampusUser } from '../../../api/uniAdminUsersApi';
import {
  Button,
  CopyableField,
  ErrorBanner,
  Modal,
  SelectFilter,
  useToast,
} from '../../../components/ui';
import { AppApiError, getErrorMessage } from '../../../core/api';
import { useTenant } from '../../../core/tenant';
import { formatGuestExpiry } from '../../../core/utils/formatters';
import { isValidEmail } from '../../../core/utils/validators';
import type { CampusUserDto, CampusUserRole } from '../../../types/accounts';
import type { CanteenDto } from '../../../types/canteens';

function toLocalDatetimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const CAMPUS_ROLES: { value: CampusUserRole; label: string }[] = [
  { value: 'STUDENT', label: 'Student (STUDENT)' },
  { value: 'TEACHER', label: 'Teacher / Faculty (TEACHER)' },
  { value: 'GUEST', label: 'Guest / Visitor (GUEST)' },
  { value: 'STAFF', label: 'Kitchen / Counter Staff (STAFF)' },
  { value: 'CANTEEN_ADMIN', label: 'Canteen Admin (CANTEEN_ADMIN)' },
];

interface CreateUserModalProps {
  open: boolean;
  canteens: CanteenDto[];
  onClose: () => void;
  onCreated: (user: CampusUserDto) => void;
}

export function CreateUserModal({ open, canteens, onClose, onCreated }: CreateUserModalProps) {
  const { pushToast } = useToast();
  const { settings } = useTenant();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<CampusUserRole>('STUDENT');
  const [canteenId, setCanteenId] = useState('');
  const [guestExpiresAt, setGuestExpiresAt] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [guestExpiryError, setGuestExpiryError] = useState<string | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{
    fullName: string;
    email: string;
    role: string;
    temporaryPassword?: string;
    guestExpiresAt?: string | null;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setFullName('');
    setEmail('');
    setRole('STUDENT');
    setCanteenId(canteens[0]?.id ?? '');
    setGuestExpiresAt('');
    setSubmitting(false);
    setFormError(null);
    setEmailError(null);
    setGuestExpiryError(null);
    setCreatedCredentials(null);
  }, [open, canteens]);

  const requiresCanteen = role === 'STAFF' || role === 'CANTEEN_ADMIN';
  const isGuest = role === 'GUEST';
  const minExpiryInput = toLocalDatetimeInputValue(new Date());

  const handleRoleChange = (nextRole: CampusUserRole) => {
    setRole(nextRole);
    if (nextRole !== 'GUEST') {
      setGuestExpiresAt('');
      setGuestExpiryError(null);
    }
  };

  const handleClose = () => {
    if (submitting) return;
    setCreatedCredentials(null);
    onClose();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setFormError(null);
    setEmailError(null);
    setGuestExpiryError(null);

    if (!fullName.trim()) {
      setFormError('Full name is required.');
      return;
    }
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid email address.');
      return;
    }
    if (requiresCanteen && !canteenId) {
      setFormError(`Select a canteen for ${role} accounts.`);
      return;
    }

    let guestExpiresIso: string | undefined;
    if (isGuest) {
      if (!guestExpiresAt) {
        setGuestExpiryError('Please select a valid future expiration date and time.');
        return;
      }
      const parsedExpiry = new Date(guestExpiresAt);
      if (Number.isNaN(parsedExpiry.getTime()) || parsedExpiry.getTime() <= Date.now()) {
        setGuestExpiryError('Please select a valid future expiration date and time.');
        return;
      }
      guestExpiresIso = parsedExpiry.toISOString();
    }

    setSubmitting(true);
    try {
      const created = await createCampusUser({
        email: email.trim().toLowerCase(),
        full_name: fullName.trim(),
        role,
        canteen_id: requiresCanteen ? canteenId : null,
        ...(isGuest && guestExpiresIso ? { guest_expires_at: guestExpiresIso } : {}),
      });
      pushToast(`User "${created.full_name}" onboarded.`, 'success');
      onCreated(created);
      if (isGuest && !created.temporary_password) {
        setFormError(
          'Guest account was created, but the server did not return a temporary password.',
        );
        return;
      }
      if (created.temporary_password) {
        setCreatedCredentials({
          fullName: created.full_name,
          email: created.email,
          role: created.role,
          temporaryPassword: created.temporary_password,
          guestExpiresAt: isGuest ? (created.guest_expires_at ?? guestExpiresIso ?? null) : null,
        });
      } else {
        onClose();
      }
    } catch (err) {
      if (err instanceof AppApiError && err.code === 'EMAIL_EXISTS') {
        setEmailError(err.message);
      } else {
        setFormError(getErrorMessage(err, 'Failed to create campus user.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isGuestSuccess = createdCredentials?.role === 'GUEST';

  return (
    <Modal
      open={open}
      title={
        createdCredentials
          ? isGuestSuccess
            ? 'Guest Account Created Successfully'
            : 'User Account Created'
          : 'Add Campus User'
      }
      description={
        createdCredentials
          ? isGuestSuccess
            ? 'Share this one-time temporary password with the guest before closing.'
            : 'Share these onboarding credentials securely with the user.'
          : 'Provision a Student, Teacher, Guest, Staff, or Canteen Admin account.'
      }
      onClose={handleClose}
      disableClose={submitting}
      footer={
        createdCredentials ? (
          <Button variant="primary" onClick={handleClose}>
            {isGuestSuccess ? 'Close' : 'Done'}
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={handleClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-campus-user-form"
              variant="primary"
              loading={submitting}
              icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
            >
              Create User
            </Button>
          </>
        )
      }
    >
      {createdCredentials ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-medium">Campus User Provisioned</p>
              <p className="mt-0.5 text-xs text-emerald-800">
                <strong>{createdCredentials.fullName}</strong> ({createdCredentials.role}) is
                ready.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <CopyableField label="Name" value={createdCredentials.fullName} monospace={false} />
            <CopyableField label="Email Address" value={createdCredentials.email} />
            {createdCredentials.temporaryPassword && (
              <CopyableField
                label="Temporary Password"
                value={createdCredentials.temporaryPassword}
                copyLabel="Copy Password"
                onCopied={() => pushToast('Temporary password copied to clipboard.', 'success')}
                onCopyError={(msg) => pushToast(msg, 'error')}
              />
            )}
            {isGuestSuccess && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="mb-0.5 text-xs font-medium text-slate-600">
                  Guest Account Expiration
                </p>
                <p className="text-sm font-medium text-slate-900">
                  {formatGuestExpiry(createdCredentials.guestExpiresAt, settings.timezone)}
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <form id="create-campus-user-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && <ErrorBanner title="Cannot Create User" message={formError} />}

          <div>
            <label htmlFor="campus-user-name" className="block text-xs font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="campus-user-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Sharma"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="campus-user-email" className="block text-xs font-medium text-slate-700">
              Institutional / User Email
            </label>
            <input
              id="campus-user-email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailError(null);
              }}
              placeholder="user@university.edu"
              className={`mt-1.5 h-9 w-full rounded-lg border bg-white px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                emailError
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-[var(--color-primary)] focus:ring-[var(--color-primary-soft)]'
              }`}
            />
            {emailError && <p className="mt-1 text-xs text-rose-600">{emailError}</p>}
          </div>

          <SelectFilter
            id="campus-user-role"
            label="Role"
            value={role}
            onChange={(val) => handleRoleChange(val as CampusUserRole)}
            options={CAMPUS_ROLES}
          />

          {isGuest && (
            <div>
              <label
                htmlFor="campus-user-guest-expiry"
                className="block text-xs font-medium text-slate-700"
              >
                Guest Account Expiry
              </label>
              <input
                id="campus-user-guest-expiry"
                name="guest_expires_at"
                type="datetime-local"
                required
                min={minExpiryInput}
                value={guestExpiresAt}
                onChange={(e) => {
                  setGuestExpiresAt(e.target.value);
                  setGuestExpiryError(null);
                }}
                className={`mt-1.5 h-9 w-full rounded-lg border bg-white px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                  guestExpiryError
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-[var(--color-primary)] focus:ring-[var(--color-primary-soft)]'
                }`}
              />
              {guestExpiryError ? (
                <p className="mt-1 text-xs text-rose-600">{guestExpiryError}</p>
              ) : (
                <p className="mt-1 text-xs text-slate-500">
                  Select a future date and time when this guest account will automatically expire.
                </p>
              )}
            </div>
          )}

          {requiresCanteen && (
            <SelectFilter
              id="campus-user-canteen"
              label="Assigned Canteen"
              value={canteenId}
              onChange={setCanteenId}
              placeholder="Select a canteen"
              options={canteens.map((c) => ({
                value: c.id,
                label: `${c.name} (${c.code})`,
              }))}
            />
          )}
        </form>
      )}
    </Modal>
  );
}
