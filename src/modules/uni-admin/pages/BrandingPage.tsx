import { Check, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { updateCurrentTenantSettings } from '../../../api/tenantsApi';
import { ColorSwatchPreview } from '../../../components/graphics';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ErrorBanner,
  StatusPill,
  useToast,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { computeTenantThemeVars } from '../../../core/tenant/tenantResolution';
import {
  COMMON_IANA_TIMEZONES,
  isSafeHttpUrl,
  isValidHexColor,
  isValidIanaTimezone,
} from '../../../core/utils/validators';
import { useUniAdminTheme } from '../context/UniAdminThemeContext';

export function BrandingPage() {
  const { settings, tenantSlug, loading, error: loadError, reloadSettings, applySettings } =
    useUniAdminTheme();
  const { pushToast } = useToast();

  const [displayName, setDisplayName] = useState(settings.display_name);
  const [logoUrl, setLogoUrl] = useState(settings.logo_url ?? '');
  const [primaryColor, setPrimaryColor] = useState(settings.primary_color);
  const [timezone, setTimezone] = useState(settings.timezone || 'Asia/Kolkata');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(settings.display_name);
    setLogoUrl(settings.logo_url ?? '');
    setPrimaryColor(settings.primary_color || '#4F46E5');
    setTimezone(settings.timezone || 'Asia/Kolkata');
    setFormError(null);
  }, [settings]);

  const timezoneOptions = useMemo(() => {
    const base = [...COMMON_IANA_TIMEZONES] as string[];
    if (timezone && !base.includes(timezone) && isValidIanaTimezone(timezone)) {
      return [timezone, ...base];
    }
    return base;
  }, [timezone]);

  const previewVars = useMemo(() => computeTenantThemeVars(primaryColor), [primaryColor]);

  const handleResetDraft = () => {
    setDisplayName(settings.display_name);
    setLogoUrl(settings.logo_url ?? '');
    setPrimaryColor(settings.primary_color || '#4F46E5');
    setTimezone(settings.timezone || 'Asia/Kolkata');
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (!displayName.trim()) {
      setFormError('Display name is required.');
      return;
    }
    if (logoUrl.trim() && !isSafeHttpUrl(logoUrl)) {
      setFormError('Logo URL must be a valid https:// URL.');
      return;
    }
    if (!isValidHexColor(primaryColor)) {
      setFormError('Primary color must match ^#[0-9A-Fa-f]{6}$ (e.g. #4F46E5).');
      return;
    }
    if (!isValidIanaTimezone(timezone)) {
      setFormError('Select a valid IANA timezone (e.g. Asia/Kolkata).');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await updateCurrentTenantSettings({
        display_name: displayName.trim(),
        logo_url: logoUrl.trim() || null,
        primary_color: primaryColor.toUpperCase(),
        timezone: timezone.trim(),
      });
      applySettings(updated);
      pushToast('White-label branding and regional settings saved.', 'success');
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save branding settings.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Branding &amp; Regional Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Customize your university white-label theme and regional timezone across the campus
          portal.
        </p>
      </div>

      {loadError && (
        <ErrorBanner
          title="Unable to load current branding"
          message={loadError}
          onRetry={() => void reloadSettings()}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-900">Portal Configuration</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Persisted to <code className="font-mono">tenant_settings</code> via{' '}
              <code className="font-mono">PUT /api/v1/tenants/current/settings</code>
            </p>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleSubmit} className="space-y-4">
              {formError && <ErrorBanner message={formError} />}

              <div>
                <label
                  htmlFor="branding-display-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Display Name
                </label>
                <input
                  id="branding-display-name"
                  type="text"
                  required
                  disabled={loading || submitting}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="RVCE Food Court"
                  className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-50"
                />
              </div>

              <div>
                <label
                  htmlFor="branding-logo-url"
                  className="block text-xs font-medium text-slate-700"
                >
                  Logo URL (optional)
                </label>
                <input
                  id="branding-logo-url"
                  type="url"
                  disabled={loading || submitting}
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://cdn.university.edu/logo.png"
                  className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-50"
                />
              </div>

              <div>
                <label
                  htmlFor="branding-primary-color"
                  className="block text-xs font-medium text-slate-700"
                >
                  Primary Brand Color
                </label>
                <div className="mt-1.5 flex items-center gap-2.5">
                  <input
                    type="color"
                    aria-label="Choose primary brand color"
                    disabled={loading || submitting}
                    value={isValidHexColor(primaryColor) ? primaryColor : '#4F46E5'}
                    onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                    className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white p-0.5 disabled:cursor-not-allowed"
                  />
                  <input
                    id="branding-primary-color"
                    type="text"
                    required
                    disabled={loading || submitting}
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    placeholder="#4F46E5"
                    className="h-9 flex-1 rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-50"
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Validated against <code className="font-mono">^#[0-9A-Fa-f]{'{6}'}$</code>.
                </p>
              </div>

              <div>
                <label
                  htmlFor="branding-timezone"
                  className="block text-xs font-medium text-slate-700"
                >
                  IANA Timezone
                </label>
                <select
                  id="branding-timezone"
                  disabled={loading || submitting}
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:bg-slate-50"
                >
                  {timezoneOptions.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={loading || submitting}
                  icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={handleResetDraft}
                >
                  Reset Changes
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={submitting}
                  disabled={loading}
                  icon={<Check className="h-4 w-4" aria-hidden="true" />}
                >
                  Save Branding Settings
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-900">Live White-Label Preview</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Preview how sidebar, buttons, and badges render with your theme tokens.
            </p>
          </CardHeader>
          <CardBody className="space-y-4">
            <ColorSwatchPreview
              displayName={displayName}
              slug={tenantSlug ?? 'campus'}
              primaryColor={primaryColor}
              logoUrl={logoUrl}
            />

            <div
              className="space-y-3 rounded-lg border border-slate-200 bg-white p-4"
              style={previewVars as React.CSSProperties}
            >
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Themed Controls Preview
              </p>

              <div className="rounded-lg bg-[var(--tenant-primary-soft)] px-3 py-2 text-sm font-medium text-[var(--tenant-primary-text)]">
                Active Sidebar Item
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button type="button" variant="primary" size="sm">
                  Primary Action
                </Button>
                <StatusPill label="Campus Badge" tone="brand" />
              </div>

              <div className="border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                Active Timezone: <span className="font-mono text-slate-700">{timezone}</span>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
