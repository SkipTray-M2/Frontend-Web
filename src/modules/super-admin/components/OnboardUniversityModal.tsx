import { KeyRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { provisionUniAdmin } from '../../../api/accountsApi';
import { createTenant } from '../../../api/tenantsApi';
import { ColorSwatchPreview } from '../../../components/graphics';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { AppApiError, getErrorMessage } from '../../../core/api';
import { formatTenantDomain, generateTempPassword } from '../../../core/utils/formatters';
import {
  COMMON_IANA_TIMEZONES,
  isSafeHttpUrl,
  isValidEmail,
  isValidHexColor,
  isValidIanaTimezone,
  isValidSlug,
  normalizeSlugDraft,
} from '../../../core/utils/validators';
import type { TenantDto } from '../../../types/tenants';
import { OnboardingCredentialCard } from './OnboardingCredentialCard';

interface OnboardUniversityModalProps {
  open: boolean;
  onClose: () => void;
  onSuccessRefresh: () => void;
}

export function OnboardUniversityModal({
  open,
  onClose,
  onSuccessRefresh,
}: OnboardUniversityModalProps) {
  const { pushToast } = useToast();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#4F46E5');
  const [timezone, setTimezone] = useState('Asia/Kolkata');

  const [provisionAdminNow, setProvisionAdminNow] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [adminEmailError, setAdminEmailError] = useState<string | null>(null);

  const [createdTenant, setCreatedTenant] = useState<TenantDto | null>(null);
  const [provisionedCreds, setProvisionedCreds] = useState<{
    email: string;
    password: string;
    adminName: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setSlug('');
    setSlugEdited(false);
    setDisplayName('');
    setLogoUrl('');
    setPrimaryColor('#4F46E5');
    setTimezone('Asia/Kolkata');
    setProvisionAdminNow(false);
    setAdminName('');
    setAdminEmail('');
    setAdminPassword('');
    setSubmitting(false);
    setFormError(null);
    setSlugError(null);
    setAdminEmailError(null);
    setCreatedTenant(null);
    setProvisionedCreds(null);
  }, [open]);

  const handleClose = () => {
    if (submitting) return;
    if (createdTenant && !provisionedCreds && provisionAdminNow) {
      pushToast(
        `${createdTenant.name} was created without a University Admin. You can provision one from University Admins.`,
        'info',
      );
    }
    if (createdTenant) {
      onSuccessRefresh();
    }
    setAdminPassword('');
    setProvisionedCreds(null);
    onClose();
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugEdited && !createdTenant) {
      setSlug(normalizeSlugDraft(val));
      setSlugError(null);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSlugError(null);
    setAdminEmailError(null);

    if (!createdTenant) {
      if (name.trim().length < 2) {
        setFormError('University name must be at least 2 characters.');
        return;
      }
      if (!isValidSlug(slug)) {
        setSlugError(
          'Slug must be 3–40 chars: lowercase letters, digits, and internal hyphens only.',
        );
        return;
      }
      if (!displayName.trim()) {
        setFormError('Display name is required.');
        return;
      }
      if (logoUrl.trim() && !isSafeHttpUrl(logoUrl)) {
        setFormError('Logo URL must be a valid https:// URL.');
        return;
      }
      if (!isValidHexColor(primaryColor)) {
        setFormError('Primary color must be a 6-digit hex code (e.g. #4F46E5).');
        return;
      }
      if (!isValidIanaTimezone(timezone)) {
        setFormError('Select a valid IANA timezone.');
        return;
      }
    }

    if (provisionAdminNow) {
      if (!adminName.trim()) {
        setFormError('Initial University Admin name is required.');
        return;
      }
      if (!isValidEmail(adminEmail)) {
        setAdminEmailError('Enter a valid institutional email address.');
        return;
      }
      if (adminPassword.length < 8) {
        setFormError('Temporary password must be at least 8 characters.');
        return;
      }
    }

    setSubmitting(true);
    let activeTenant = createdTenant;

    try {
      if (!activeTenant) {
        activeTenant = await createTenant({
          name: name.trim(),
          slug: slug.trim(),
          display_name: displayName.trim(),
          ...(logoUrl.trim() ? { logo_url: logoUrl.trim() } : {}),
          primary_color: primaryColor.toUpperCase(),
          timezone: timezone.trim(),
        });
        setCreatedTenant(activeTenant);
      }

      if (!provisionAdminNow) {
        pushToast(`${activeTenant.name} onboarded successfully.`, 'success');
        onSuccessRefresh();
        onClose();
        return;
      }

      const adminRes = await provisionUniAdmin({
        tenant_id: activeTenant.id,
        name: adminName.trim(),
        email: adminEmail.trim().toLowerCase(),
        password: adminPassword,
      });

      setProvisionedCreds({
        email: adminRes.email,
        password: adminPassword,
        adminName: adminRes.name,
      });
      pushToast(`${activeTenant.name} and initial University Admin created.`, 'success');
    } catch (err) {
      if (err instanceof AppApiError && err.code === 'SLUG_EXISTS') {
        setSlugError(err.message);
      } else if (err instanceof AppApiError && err.code === 'EMAIL_EXISTS') {
        setAdminEmailError(err.message);
      } else {
        setFormError(getErrorMessage(err, 'Failed to onboard university.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={provisionedCreds ? 'University Onboarding Complete' : 'Onboard University'}
      description={
        provisionedCreds
          ? 'Tenant created and initial University Admin provisioned.'
          : 'Register a new university tenant and white-label configuration.'
      }
      onClose={handleClose}
      disableClose={submitting}
      maxWidthClass="max-w-xl"
      footer={
        provisionedCreds ? (
          <Button variant="primary" onClick={handleClose}>
            Done
          </Button>
        ) : (
          <>
            {createdTenant ? (
              <Button variant="secondary" onClick={handleClose} disabled={submitting}>
                Finish Without Admin
              </Button>
            ) : (
              <Button variant="secondary" onClick={handleClose} disabled={submitting}>
                Cancel
              </Button>
            )}
            <Button type="submit" form="onboard-university-form" loading={submitting}>
              {createdTenant
                ? 'Retry Admin Provisioning'
                : provisionAdminNow
                  ? 'Create University & Admin'
                  : 'Create University'}
            </Button>
          </>
        )
      }
    >
      {provisionedCreds && createdTenant ? (
        <OnboardingCredentialCard
          universityName={createdTenant.name}
          tenantSlug={createdTenant.slug}
          adminName={provisionedCreds.adminName}
          email={provisionedCreds.email}
          temporaryPassword={provisionedCreds.password}
        />
      ) : (
        <form id="onboard-university-form" onSubmit={handleSubmit} className="space-y-4">
          {createdTenant && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              University <strong>{createdTenant.name}</strong> has already been created. Fix the
              admin details below to retry provisioning, or click{' '}
              <strong>Finish Without Admin</strong>.
            </div>
          )}

          {formError && <ErrorBanner message={formError} />}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tenant-name" className="block text-xs font-medium text-slate-700">
                University Legal Name
              </label>
              <input
                id="tenant-name"
                type="text"
                required
                disabled={Boolean(createdTenant)}
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="RV College of Engineering"
                className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="tenant-display-name" className="block text-xs font-medium text-slate-700">
                Display Name
              </label>
              <input
                id="tenant-display-name"
                type="text"
                required
                disabled={Boolean(createdTenant)}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="RVCE Food Court"
                className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="tenant-slug" className="block text-xs font-medium text-slate-700">
                Subdomain Slug
              </label>
              <span className="font-mono text-[11px] text-slate-500">
                {slug ? formatTenantDomain(slug) : '<slug>.skiptray.com'}
              </span>
            </div>
            <input
              id="tenant-slug"
              type="text"
              required
              disabled={Boolean(createdTenant)}
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(e.target.value.toLowerCase());
                setSlugError(null);
              }}
              placeholder="rvce"
              className={`mt-1.5 h-9 w-full rounded-lg border px-3 font-mono text-sm text-slate-900 focus:ring-2 focus:outline-none disabled:bg-slate-100 ${
                slugError || (slug && !isValidSlug(slug))
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
              }`}
            />
            {slugError ? (
              <p className="mt-1 text-xs text-rose-600">{slugError}</p>
            ) : slug && !isValidSlug(slug) ? (
              <p className="mt-1 text-xs text-rose-600">
                Must match 3–40 chars: lowercase alphanumeric with internal hyphens only.
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tenant-color" className="block text-xs font-medium text-slate-700">
                Primary Color
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Pick university brand color"
                  disabled={Boolean(createdTenant)}
                  value={isValidHexColor(primaryColor) ? primaryColor : '#4F46E5'}
                  onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                  className="h-9 w-11 cursor-pointer rounded border border-slate-300 bg-white p-0.5 disabled:cursor-not-allowed"
                />
                <input
                  id="tenant-color"
                  type="text"
                  disabled={Boolean(createdTenant)}
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-9 flex-1 rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="tenant-timezone" className="block text-xs font-medium text-slate-700">
                Timezone
              </label>
              <select
                id="tenant-timezone"
                disabled={Boolean(createdTenant)}
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
              >
                {COMMON_IANA_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="tenant-logo-url" className="block text-xs font-medium text-slate-700">
              Logo URL (optional)
            </label>
            <input
              id="tenant-logo-url"
              type="url"
              disabled={Boolean(createdTenant)}
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://cdn.example.edu/logo.png"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-100"
            />
          </div>

          <ColorSwatchPreview
            displayName={displayName || name}
            slug={slug}
            primaryColor={primaryColor}
            logoUrl={logoUrl}
          />

          <div className="border-t border-slate-200 pt-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={provisionAdminNow}
                disabled={Boolean(createdTenant)}
                onChange={(e) => setProvisionAdminNow(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Provision initial University Admin now
            </label>

            {provisionAdminNow && (
              <div className="mt-3 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div>
                  <label htmlFor="onboard-admin-name" className="block text-xs font-medium text-slate-700">
                    Admin Full Name
                  </label>
                  <input
                    id="onboard-admin-name"
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Ananya Rao"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="onboard-admin-email" className="block text-xs font-medium text-slate-700">
                    Institutional Email
                  </label>
                  <input
                    id="onboard-admin-email"
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => {
                      setAdminEmail(e.target.value);
                      setAdminEmailError(null);
                    }}
                    placeholder="uniadmin@university.edu"
                    className={`mt-1 h-9 w-full rounded-lg border bg-white px-3 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                      adminEmailError
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
                    }`}
                  />
                  {adminEmailError && (
                    <p className="mt-1 text-xs text-rose-600">{adminEmailError}</p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="onboard-admin-pw" className="block text-xs font-medium text-slate-700">
                      Temporary Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setAdminPassword(generateTempPassword())}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      <KeyRound className="h-3 w-3" aria-hidden="true" />
                      Generate Strong Temp Password
                    </button>
                  </div>
                  <input
                    id="onboard-admin-pw"
                    type="text"
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}
