import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { listUniAdmins } from '../../../api/accountsApi';
import { updateTenantSettings } from '../../../api/tenantsApi';
import { ColorSwatchPreview } from '../../../components/graphics';
import { Button, Drawer, ErrorBanner, StatusPill, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import {
  COMMON_IANA_TIMEZONES,
  isSafeHttpUrl,
  isValidHexColor,
  isValidIanaTimezone,
} from '../../../core/utils/validators';
import type { UniAdminDto } from '../../../types/accounts';
import type { PaginatedResponse } from '../../../types/common';
import type { TenantDto, TenantSettingsDto } from '../../../types/tenants';

interface TenantSettingsDrawerProps {
  tenant: TenantDto | null;
  onClose: () => void;
  onSaved: (tenantId: string, updated: TenantSettingsDto) => void;
}

export function TenantSettingsDrawer({ tenant, onClose, onSaved }: TenantSettingsDrawerProps) {
  const { pushToast } = useToast();
  const [displayName, setDisplayName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#4F46E5');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [submitting, setSubmitting] = useState(false);
  const [removingLogo, setRemovingLogo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [adminsPage, setAdminsPage] = useState(1);
  const [adminsData, setAdminsData] = useState<PaginatedResponse<UniAdminDto> | null>(null);
  const [adminsLoading, setAdminsLoading] = useState(false);
  const [adminsError, setAdminsError] = useState<string | null>(null);

  useEffect(() => {
    if (!tenant) return;
    setDisplayName(tenant.settings.display_name);
    setLogoUrl(tenant.settings.logo_url ?? '');
    setPrimaryColor(tenant.settings.primary_color);
    setTimezone(tenant.settings.timezone || 'Asia/Kolkata');
    setRemovingLogo(false);
    setError(null);
    setAdminsPage(1);
  }, [tenant]);

  useEffect(() => {
    if (!tenant) return;
    const controller = new AbortController();
    setAdminsLoading(true);
    setAdminsError(null);
    listUniAdmins({ tenantId: tenant.id, page: adminsPage }, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setAdminsData(res);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        setAdminsError(getErrorMessage(err, 'Failed to load University Admins.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setAdminsLoading(false);
      });
    return () => controller.abort();
  }, [tenant, adminsPage]);

  if (!tenant) return null;

  const isBusy = submitting || removingLogo;
  const hasLogo = Boolean(logoUrl.trim());
  const timezoneOptions = COMMON_IANA_TIMEZONES.includes(
    timezone as (typeof COMMON_IANA_TIMEZONES)[number],
  )
    ? COMMON_IANA_TIMEZONES
    : ([timezone, ...COMMON_IANA_TIMEZONES] as const);

  const handleRemoveLogo = async () => {
    if (isBusy) return;
    setError(null);
    setRemovingLogo(true);
    try {
      const updated = await updateTenantSettings(tenant.id, {
        ...tenant.settings,
        logo_url: null,
      });
      setLogoUrl('');
      pushToast(`Logo removed for ${tenant.name}.`, 'success');
      onSaved(tenant.id, updated);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to remove university logo.'));
    } finally {
      setRemovingLogo(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!displayName.trim()) {
      setError('Display name is required.');
      return;
    }
    if (logoUrl.trim() && !isSafeHttpUrl(logoUrl)) {
      setError('Logo URL must be a valid https:// URL.');
      return;
    }
    if (!isValidHexColor(primaryColor)) {
      setError('Primary color must be a 6-digit hex value (e.g. #4F46E5).');
      return;
    }
    if (!isValidIanaTimezone(timezone)) {
      setError('Enter a valid IANA timezone (e.g. Asia/Kolkata).');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await updateTenantSettings(tenant.id, {
        ...tenant.settings,
        display_name: displayName.trim(),
        logo_url: logoUrl.trim() || null,
        primary_color: primaryColor.toUpperCase(),
        timezone: timezone.trim(),
      });
      pushToast(`White-label settings updated for ${tenant.name}.`, 'success');
      onSaved(tenant.id, updated);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update tenant settings.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      open={Boolean(tenant)}
      title="White-Label Settings Override"
      description={`${tenant.name} (${tenant.slug}.skiptray.com)`}
      onClose={onClose}
      disableClose={isBusy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isBusy}>
            Cancel
          </Button>
          <Button type="submit" form="tenant-settings-form" loading={submitting} disabled={removingLogo}>
            Save Settings
          </Button>
        </>
      }
    >
      <form id="tenant-settings-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner message={error} />}

        <ColorSwatchPreview
          key={logoUrl.trim() || 'no-logo'}
          displayName={displayName}
          slug={tenant.slug}
          primaryColor={primaryColor}
          logoUrl={logoUrl.trim() || null}
        />

        <div>
          <label htmlFor="settings-display-name" className="block text-xs font-medium text-slate-700">
            Display Name
          </label>
          <input
            id="settings-display-name"
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="settings-logo-url" className="block text-xs font-medium text-slate-700">
              Logo URL (optional)
            </label>
            {hasLogo && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                loading={removingLogo}
                disabled={submitting}
                onClick={() => void handleRemoveLogo()}
                icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                className="h-6 px-2 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              >
                Remove Logo
              </Button>
            )}
          </div>
          <input
            id="settings-logo-url"
            type="url"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://cdn.example.edu/logo.png"
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="settings-primary-color" className="block text-xs font-medium text-slate-700">
            Primary Brand Color
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick primary color"
              value={isValidHexColor(primaryColor) ? primaryColor : '#4F46E5'}
              onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
              className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
            />
            <input
              id="settings-primary-color"
              type="text"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="h-9 flex-1 rounded-lg border border-slate-300 px-3 font-mono text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="settings-timezone" className="block text-xs font-medium text-slate-700">
            Timezone
          </label>
          <select
            id="settings-timezone"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {timezoneOptions.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>

        <div className="border-t border-slate-200 pt-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              University Admins
            </h3>
            {adminsData && (
              <span className="font-mono text-[11px] tabular-nums text-slate-500">
                {adminsData.count} total
              </span>
            )}
          </div>

          {adminsError && <ErrorBanner message={adminsError} />}

          {adminsLoading ? (
            <div className="space-y-2">
              <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
              <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
            </div>
          ) : !adminsData || adminsData.results.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-500">
              No University Admins provisioned for this tenant yet.
            </p>
          ) : (
            <div className="space-y-2">
              <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                {adminsData.results.map((admin) => (
                  <li
                    key={admin.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{admin.name}</p>
                      <p className="truncate text-slate-500">{admin.email}</p>
                    </div>
                    <StatusPill
                      label={admin.must_change_password ? 'Pending' : 'Active'}
                      tone={admin.must_change_password ? 'amber' : 'emerald'}
                    />
                  </li>
                ))}
              </ul>

              {(() => {
                const pageSize = adminsData.page_size ?? 20;
                const totalPages = Math.max(1, Math.ceil(adminsData.count / pageSize));
                const hasPrevious = Boolean(adminsData.previous) || adminsPage > 1;
                const hasNext = Boolean(adminsData.next) || adminsPage < totalPages;
                return (
                  <div className="flex items-center justify-between pt-1 text-xs text-slate-600">
                    <span className="tabular-nums">
                      Page {adminsPage} of {totalPages}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={!hasPrevious}
                        onClick={() => setAdminsPage((p) => Math.max(1, p - 1))}
                        icon={<ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Previous
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={!hasNext}
                        onClick={() => setAdminsPage((p) => p + 1)}
                      >
                        Next
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </form>
    </Drawer>
  );
}
