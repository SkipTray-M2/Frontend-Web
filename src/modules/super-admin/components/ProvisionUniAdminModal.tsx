import { useEffect, useState, type FormEvent } from 'react';
import { provisionUniAdmin } from '../../../api/accountsApi';
import { Button, ErrorBanner, Modal, SelectFilter, useToast } from '../../../components/ui';
import { AppApiError, getErrorMessage } from '../../../core/api';
import { isValidEmail } from '../../../core/utils/validators';
import type { TenantDto } from '../../../types/tenants';
import { OnboardingCredentialCard } from './OnboardingCredentialCard';

interface ProvisionUniAdminModalProps {
  open: boolean;
  tenants: TenantDto[];
  onClose: () => void;
  onProvisioned: () => void;
}

export function ProvisionUniAdminModal({
  open,
  tenants,
  onClose,
  onProvisioned,
}: ProvisionUniAdminModalProps) {
  const { pushToast } = useToast();

  const [tenantId, setTenantId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [credentialView, setCredentialView] = useState<{
    universityName: string;
    tenantSlug: string;
    adminName: string;
    email: string;
    password?: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const firstActive = tenants.find((t) => t.is_active);
    setTenantId(firstActive?.id ?? tenants[0]?.id ?? '');
    setName('');
    setEmail('');
    setPassword('');
    setSubmitting(false);
    setFormError(null);
    setEmailError(null);
    setCredentialView(null);
  }, [open, tenants]);

  const selectedTenant = tenants.find((t) => t.id === tenantId);
  const canProvision = Boolean(selectedTenant && selectedTenant.is_active);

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

    if (!selectedTenant) {
      setFormError('Select a target university.');
      return;
    }
    if (!selectedTenant.is_active) {
      setFormError('Provisioning is disabled while the selected university is suspended.');
      return;
    }
    if (!name.trim()) {
      setFormError('Admin name is required.');
      return;
    }
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid institutional email address.');
      return;
    }
    if (password && password.length < 8) {
      setFormError('Optional password must be at least 8 characters if provided.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await provisionUniAdmin(selectedTenant.id, {
        email: email.trim().toLowerCase(),
        full_name: name.trim(),
        ...(password ? { password } : {}),
      });

      const resolvedName = res.full_name ?? res.name ?? name.trim();
      const resolvedPassword = res.temporary_password ?? (password || undefined);

      setCredentialView({
        universityName: selectedTenant.name,
        tenantSlug: selectedTenant.slug,
        adminName: resolvedName,
        email: res.email,
        password: resolvedPassword,
      });
      pushToast(`Provisioned ${resolvedName} for ${selectedTenant.name}.`, 'success');
      onProvisioned();
    } catch (err) {
      if (err instanceof AppApiError && err.code === 'EMAIL_EXISTS') {
        setEmailError(err.message);
      } else {
        setFormError(getErrorMessage(err, 'Failed to provision University Admin.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={credentialView ? 'Onboarding Credentials' : 'Provision University Admin'}
      description={
        credentialView
          ? 'Copy and share these one-time credentials securely.'
          : 'Create a UNI_ADMIN account bound to an active university.'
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
            <Button
              type="submit"
              form="provision-uni-admin-form"
              loading={submitting}
              disabled={!canProvision}
            >
              Provision Admin
            </Button>
          </>
        )
      }
    >
      {credentialView ? (
        <OnboardingCredentialCard
          universityName={credentialView.universityName}
          tenantSlug={credentialView.tenantSlug}
          adminName={credentialView.adminName}
          email={credentialView.email}
          temporaryPassword={credentialView.password}
        />
      ) : (
        <form id="provision-uni-admin-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && <ErrorBanner message={formError} />}

          {selectedTenant && !selectedTenant.is_active && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <strong>{selectedTenant.name}</strong> is currently suspended. Activate this
              university before provisioning a University Admin.
            </div>
          )}

          <SelectFilter
            id="provision-tenant-select"
            label="Target University"
            value={tenantId}
            onChange={setTenantId}
            placeholder="Select a university"
            options={tenants.map((t) => ({
              value: t.id,
              label: t.is_active ? `${t.name} (${t.slug})` : `${t.name} (Suspended)`,
              disabled: !t.is_active,
            }))}
          />

          <div>
            <label htmlFor="admin-name-input" className="block text-xs font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="admin-name-input"
              type="text"
              required
              disabled={!canProvision}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ananya Rao"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <div>
            <label htmlFor="admin-email-input" className="block text-xs font-medium text-slate-700">
              Institutional Email
            </label>
            <input
              id="admin-email-input"
              type="email"
              required
              disabled={!canProvision}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailError(null);
              }}
              placeholder="admin@university.edu"
              className={`mt-1.5 h-9 w-full rounded-lg border px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none disabled:bg-slate-100 ${
                emailError
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
              }`}
            />
            {emailError && <p className="mt-1 text-xs text-rose-600">{emailError}</p>}
          </div>

          <div>
            <label htmlFor="admin-pw-input" className="block text-xs font-medium text-slate-700">
              Password (optional)
            </label>
            <input
              id="admin-pw-input"
              type="password"
              autoComplete="new-password"
              disabled={!canProvision}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Leave blank to generate temporary password on server"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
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
