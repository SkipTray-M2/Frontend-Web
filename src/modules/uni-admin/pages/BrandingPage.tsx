import { Check, Clock, Palette, RotateCcw, Save } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { updateCurrentTenantSettings } from '../../../api/tenantsApi';
import { ColorSwatchPreview } from '../../../components/graphics';
import { Button, Card, CardBody, ErrorBanner, SkeletonFormCard, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { useTenant } from '../../../core/tenant';
import { formatTenantDomain } from '../../../core/utils/formatters';
import {
  COMMON_IANA_TIMEZONES,
  isSafeHttpUrl,
  isValidHexColor,
  isValidIanaTimezone,
} from '../../../core/utils/validators';

export function BrandingPage() {
  const {
    settings,
    tenantSlug,
    loading: tenantLoading,
    tenantError,
    applySettings,
    refreshTenantSettings,
  } = useTenant();
  const { pushToast } = useToast();

  const [displayName, setDisplayName] = useState(settings.display_name);
  const [logoUrl, setLogoUrl] = useState(settings.logo_url ?? '');
  const [primaryColor, setPrimaryColor] = useState(settings.primary_color);
  const [timezone, setTimezone] = useState(settings.timezone || 'Asia/Kolkata');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logoPreviewFailed, setLogoPreviewFailed] = useState(false);

  const resetToSettings = useCallback(() => {
    setDisplayName(settings.display_name);
    setLogoUrl(settings.logo_url ?? '');
    setPrimaryColor(settings.primary_color);
    setTimezone(settings.timezone || 'Asia/Kolkata');
    setLogoPreviewFailed(false);
    setError(null);
  }, [settings]);

  useEffect(() => {
    resetToSettings();
  }, [resetToSettings]);

  const isDirty =
    displayName !== settings.display_name ||
    logoUrl !== (settings.logo_url ?? '') ||
    primaryColor !== settings.primary_color ||
    timezone !== (settings.timezone || 'Asia/Kolkata');

  const trimmedColor = primaryColor.trim().toUpperCase();
  const validColor = isValidHexColor(trimmedColor);
  const validLogo = !logoUrl.trim() || isSafeHttpUrl(logoUrl.trim());
  const validTz = isValidIanaTimezone(timezone);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!displayName.trim()) {
      setError('Display name is required.');
      return;
    }
    if (!validLogo) {
      setError('Logo URL must be a valid HTTPS URL (or HTTP in local dev).');
      return;
    }
    if (!validColor) {
      setError('Primary color must be a valid 6-digit hex code (e.g. #4F46E5).');
      return;
    }
    if (!validTz) {
      setError('Enter a valid IANA timezone (e.g. Asia/Kolkata).');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await updateCurrentTenantSettings({
        display_name: displayName.trim(),
        logo_url: logoUrl.trim() || null,
        primary_color: trimmedColor,
        timezone: timezone.trim(),
      });
      applySettings(updated, tenantSlug);
      pushToast('University branding and regional settings saved.', 'success');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save branding settings.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Branding &amp; Regional Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Customize white-label campus branding and timezone rules for your university portal and
          consumer app.
        </p>
      </div>

      {tenantError && (
        <ErrorBanner
          title="Unable to Load Branding Settings"
          message={tenantError}
          onRetry={() => void refreshTenantSettings()}
        />
      )}

      {tenantLoading ? (
        <SkeletonFormCard />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardBody>
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && <ErrorBanner title="Validation Error" message={error} />}

              <div>
                <label
                  htmlFor="branding-display-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Campus Display Name
                </label>
                <input
                  id="branding-display-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="RVCE Food Court"
                  className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="branding-logo-url"
                  className="block text-xs font-medium text-slate-700"
                >
                  Logo URL (Optional)
                </label>
                <input
                  id="branding-logo-url"
                  type="url"
                  value={logoUrl}
                  onChange={(e) => {
                    setLogoUrl(e.target.value);
                    setLogoPreviewFailed(false);
                  }}
                  placeholder="https://cdn.university.edu/logo.png"
                  className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
                />
                {!validLogo && (
                  <p className="mt-1 text-xs text-rose-600">
                    Provide a valid https:// URL or leave blank.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="branding-primary-color"
                  className="block text-xs font-medium text-slate-700"
                >
                  Primary Brand Color
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  <input
                    type="color"
                    aria-label="Pick primary brand color"
                    value={validColor ? trimmedColor : '#4F46E5'}
                    onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                    className="h-9 w-12 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                  />
                  <input
                    id="branding-primary-color"
                    type="text"
                    required
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    placeholder="#4F46E5"
                    className="h-9 w-36 rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 uppercase focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
                  />
                  {!validColor && (
                    <span className="text-xs text-rose-600">Format: #RRGGBB</span>
                  )}
                </div>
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
                  value={
                    COMMON_IANA_TIMEZONES.includes(
                      timezone as (typeof COMMON_IANA_TIMEZONES)[number],
                    )
                      ? timezone
                      : '__custom__'
                  }
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') {
                      setTimezone(e.target.value);
                    }
                  }}
                  className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
                >
                  {COMMON_IANA_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                  {!COMMON_IANA_TIMEZONES.includes(
                    timezone as (typeof COMMON_IANA_TIMEZONES)[number],
                  ) && <option value="__custom__">Custom ({timezone})</option>}
                </select>
                <input
                  type="text"
                  aria-label="Custom IANA timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  placeholder="Asia/Kolkata"
                  className="mt-2 h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-700 focus:border-[var(--color-primary)] focus:bg-white focus:outline-none"
                />
                {!validTz && (
                  <p className="mt-1 text-xs text-rose-600">
                    Invalid IANA timezone identifier.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting || !isDirty}
                  onClick={resetToSettings}
                  icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Reset Draft
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={submitting}
                  icon={<Save className="h-4 w-4" aria-hidden="true" />}
                >
                  Save Branding Settings
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>

        <Card className="lg:col-span-2">
          <CardBody className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
              <Palette className="h-3.5 w-3.5" aria-hidden="true" />
              Live White-Label Preview
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-xs">
              <div
                className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3"
                style={{
                  borderTopWidth: '3px',
                  borderTopColor: validColor ? trimmedColor : '#4F46E5',
                }}
              >
                {logoUrl.trim() && validLogo && !logoPreviewFailed ? (
                  <img
                    src={logoUrl.trim()}
                    alt="Logo preview"
                    onError={() => setLogoPreviewFailed(true)}
                    className="h-9 w-9 rounded-lg border border-slate-200 object-contain p-0.5"
                  />
                ) : (
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold text-white"
                    style={{ backgroundColor: validColor ? trimmedColor : '#4F46E5' }}
                  >
                    {(displayName.trim() || 'S').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {displayName.trim() || 'Campus Dining'}
                  </p>
                  <p className="truncate font-mono text-[11px] text-slate-500">
                    {formatTenantDomain(tenantSlug || 'campus')}
                  </p>
                </div>
              </div>

              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 shadow-2xs">
                  <span className="text-xs font-medium text-slate-700">Active Nav Item</span>
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: `${validColor ? trimmedColor : '#4F46E5'}1A`,
                      color: validColor ? trimmedColor : '#4F46E5',
                    }}
                  >
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Selected
                  </span>
                </div>

                <button
                  type="button"
                  disabled
                  className="w-full rounded-lg px-3 py-2 text-xs font-semibold text-white"
                  style={{ backgroundColor: validColor ? trimmedColor : '#4F46E5' }}
                >
                  Primary Action Button
                </button>

                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {validTz ? timezone : 'Invalid timezone'}
                  </span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    {validColor ? trimmedColor : '#4F46E5'}
                  </span>
                </div>
              </div>
            </div>

            <ColorSwatchPreview
              displayName={displayName.trim() || 'Campus Dining'}
              slug={tenantSlug ?? 'campus'}
              primaryColor={validColor ? trimmedColor : '#4F46E5'}
              logoUrl={logoUrl.trim() || null}
            />
          </CardBody>
        </Card>
      </div>
      )}
    </div>
  );
}
