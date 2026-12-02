import { KeyRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { provisionUniAdmin } from '../../../api/accountsApi';
import { Button, ErrorBanner, Modal, SelectFilter, useToast } from '../../../components/ui';
import { AppApiError, getErrorMessage } from '../../../core/api';
import { generateTempPassword } from '../../../core/utils/formatters';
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
    password: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const firstActive = tenants.find((t) => t.is_active);
    setTenantId(firstActive?.id ?? '');
    setName('');
    setEmail('');
    setPassword('');
    setSubmitting(false);
    setFormError(null);
    setEmailError(null);
    setCredentialView(null);
  }, [open, tenants]);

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

    const selectedTenant = tenants.find((t) => t.id === tenantId);
    if (!selectedTenant) {
      setFormError('Select a target university.');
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
    if (password.length < 8) {
      setFormError('Temporary password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await provisionUniAdmin({
        tenant_id: selectedTenant.id,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });

      setCredentialView({
        universityName: selectedTenant.name,
        tenantSlug: selectedTenant.slug,
        adminName: res.name,
        email: res.email,
        password,
      });
      pushToast(`Provisioned ${res.name} for ${selectedTenant.name}.`, 'success');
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
            <Button type="submit" form="provision-uni-admin-form" loading={submitting}>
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
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ananya Rao"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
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
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailError(null);
              }}
              placeholder="admin@university.edu"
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
              <label htmlFor="admin-pw-input" className="block text-xs font-medium text-slate-700">
                Temporary Password
              </label>
              <button
                type="button"
                onClick={() => setPassword(generateTempPassword())}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                <KeyRound className="h-3 w-3" aria-hidden="true" />
                Generate Password
              </button>
            </div>
            <input
              id="admin-pw-input"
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
