import { LogOut, Pencil, Phone } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { updateMe } from '../api/accountsApi';
import { AppApiError, getErrorMessage } from '../core/api';
import { useAuth } from '../core/auth';
import { isValidPhoneNumber, normalizePhoneNumber } from '../core/utils/validators';
import { Button, ErrorBanner, Modal, StatusPill, useToast } from './ui';

interface AccountProfileFooterProps {
  defaultName?: string;
  defaultEmail?: string;
  showRolePill?: boolean;
  onAfterSignOut?: () => void;
}

export function AccountProfileFooter({
  defaultName = 'Operator',
  defaultEmail = '',
  showRolePill = true,
  onAfterSignOut,
}: AccountProfileFooterProps) {
  const { profile, signOut, refreshProfile } = useAuth();
  const { pushToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (modalOpen) {
      setPhoneInput(profile?.phone_number ?? '');
      setValidationError(null);
      setApiError(null);
    }
  }, [modalOpen, profile?.phone_number]);

  const handleSignOut = async () => {
    await signOut();
    onAfterSignOut?.();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);
    setApiError(null);

    const trimmed = phoneInput.trim();
    let nextPhone: string | null = null;

    if (trimmed !== '') {
      if (!isValidPhoneNumber(trimmed)) {
        setValidationError(
          'Enter a valid phone number in international format (e.g. +919876543210).',
        );
        return;
      }
      nextPhone = normalizePhoneNumber(trimmed);
    }

    setSaving(true);
    try {
      await updateMe({ phone_number: nextPhone });
      await refreshProfile();
      pushToast(
        nextPhone
          ? `Phone number updated to ${nextPhone}.`
          : 'Phone number removed from your profile.',
        'success',
      );
      setModalOpen(false);
    } catch (err) {
      if (err instanceof AppApiError && (err.code === 'INVALID_PHONE_NUMBER' || err.status === 400)) {
        setApiError(
          getErrorMessage(
            err,
            'Enter a valid phone number in international format (e.g. +919876543210).',
          ),
        );
      } else {
        setApiError(getErrorMessage(err, 'Unable to update your phone number.'));
      }
    } finally {
      setSaving(false);
    }
  };

  const formattedRole = profile?.role
    ? profile.role === 'UNI_ADMIN'
      ? 'UNI ADMIN'
      : profile.role.replace(/_/g, ' ')
    : null;

  return (
    <>
      <div className="border-t border-slate-200 p-4">
        <div className="mb-3 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-medium text-slate-900">
              {profile?.name ?? defaultName}
            </p>
            {showRolePill && formattedRole && (
              <StatusPill
                label={formattedRole}
                tone={profile?.role === 'CANTEEN_ADMIN' ? 'amber' : 'indigo'}
              />
            )}
          </div>
          <p className="truncate text-xs text-slate-500">{profile?.email ?? defaultEmail}</p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="group flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left text-xs text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            title="Edit account phone number"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-slate-600" aria-hidden="true" />
              <span className="truncate font-mono tabular-nums">
                {profile?.phone_number || 'Add phone number'}
              </span>
            </span>
            <Pencil className="h-3 w-3 shrink-0 text-slate-400 group-hover:text-slate-600" aria-hidden="true" />
          </button>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void handleSignOut()}
          icon={<LogOut className="h-3.5 w-3.5" aria-hidden="true" />}
          className="w-full"
        >
          Sign Out
        </Button>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        disableClose={saving}
        title="Account Profile"
        description="View your operator account details and update your contact phone number."
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" form="account-profile-form" variant="primary" loading={saving}>
              Save Phone Number
            </Button>
          </>
        }
      >
        <form id="account-profile-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {apiError && <ErrorBanner title="Cannot Update Phone Number" message={apiError} />}

          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Name</span>
              <span className="font-medium text-slate-900">{profile?.name ?? defaultName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Email</span>
              <span className="font-medium text-slate-900">{profile?.email ?? '—'}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Role</span>
              <span className="font-medium text-slate-900">{formattedRole ?? '—'}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Current Phone</span>
              <span className="font-mono font-medium text-slate-900 tabular-nums">
                {profile?.phone_number ?? 'Not set'}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="account-phone-number" className="block text-xs font-medium text-slate-700">
              Phone Number
            </label>
            <input
              id="account-phone-number"
              type="tel"
              value={phoneInput}
              onChange={(e) => {
                setPhoneInput(e.target.value);
                setValidationError(null);
                setApiError(null);
              }}
              placeholder="+919876543210"
              autoComplete="tel"
              className={`mt-1.5 h-9 w-full rounded-lg border px-3 font-mono text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                validationError
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
              }`}
            />
            {validationError ? (
              <p className="mt-1 text-xs text-rose-600">{validationError}</p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">
                Use international E.164 format (e.g. +919876543210), or leave blank to clear.
              </p>
            )}
          </div>
        </form>
      </Modal>
    </>
  );
}
