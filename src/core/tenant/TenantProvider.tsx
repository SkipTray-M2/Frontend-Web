import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import { getCurrentTenantSettings } from '../../api/tenantsApi';
import type { TenantSettingsDto } from '../../types/tenants';
import {
  isTenantInactiveError,
  setActiveTenantSlug,
  setTenantInactiveHandler,
} from '../api';
import { getErrorMessage } from '../api/errors';
import { useAuth } from '../auth';
import { isValidHexColor, isValidSlug } from '../utils/validators';

const DEFAULT_SECONDARY_COLOR = '#6366F1';

const DEFAULT_SETTINGS: TenantSettingsDto = {
  display_name: 'SkipTray Campus',
  logo_url: null,
  primary_color: '#4F46E5',
  secondary_color: DEFAULT_SECONDARY_COLOR,
  timezone: 'Asia/Kolkata',
};

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  if (!isValidHexColor(hex)) return null;
  const clean = hex.slice(1);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return { r, g, b };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function deriveThemeTokens(primaryColor: string): {
  primary: string;
  hover: string;
  soft: string;
} {
  const safeHex = isValidHexColor(primaryColor) ? primaryColor.toUpperCase() : '#4F46E5';
  const rgb = hexToRgb(safeHex);
  if (!rgb) {
    return { primary: '#4F46E5', hover: '#4338CA', soft: '#EEF2FF' };
  }
  const hover = rgbToHex(rgb.r * 0.85, rgb.g * 0.85, rgb.b * 0.85);
  const soft = rgbToHex(
    rgb.r + (255 - rgb.r) * 0.89,
    rgb.g + (255 - rgb.g) * 0.89,
    rgb.b + (255 - rgb.b) * 0.89,
  );
  return { primary: safeHex, hover, soft };
}

function applyCssThemeVariables(
  primaryColor: string,
  secondaryColor?: string | null,
): void {
  const tokens = deriveThemeTokens(primaryColor);
  const trimmedSecondary = secondaryColor?.trim() ?? '';
  const safeSecondary = isValidHexColor(trimmedSecondary)
    ? trimmedSecondary.toUpperCase()
    : DEFAULT_SECONDARY_COLOR;
  const root = document.documentElement.style;
  root.setProperty('--color-primary', tokens.primary);
  root.setProperty('--color-primary-hover', tokens.hover);
  root.setProperty('--color-primary-soft', tokens.soft);
  root.setProperty('--color-secondary', safeSecondary);
}

function extractSubdomainSlug(hostname: string): string | null {
  const host = hostname.toLowerCase();
  if (!host || host === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return null;
  }
  const parts = host.split('.');
  // Supports <slug>.skiptray.com or <slug>.localhost
  if (parts.length >= 3 || (parts.length === 2 && parts[1] === 'localhost')) {
    const candidate = parts[0] ?? '';
    if (candidate === 'admin' || candidate === 'www' || candidate === 'api') {
      return null;
    }
    if (isValidSlug(candidate)) {
      return candidate;
    }
  }
  return null;
}

export type TenantStatus = 'idle' | 'loading' | 'active' | 'inactive' | 'error';

interface TenantContextValue {
  tenantSlug: string | null;
  settings: TenantSettingsDto;
  loading: boolean;
  tenantStatus: TenantStatus;
  tenantError: string | null;
  inactiveMessage: string | null;
  isCampusBranded: boolean;
  applySettings: (next: TenantSettingsDto, slugOverride?: string | null) => void;
  refreshTenantSettings: () => Promise<void>;
}

const TenantContext = createContext<TenantContextValue | null>(null);

export function TenantProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { status, profile, tenantInactiveMessage } = useAuth();

  const subdomainSlug = useMemo(() => extractSubdomainSlug(window.location.hostname), []);
  const [tenantSlug, setTenantSlug] = useState<string | null>(() => subdomainSlug);
  const [settings, setSettings] = useState<TenantSettingsDto>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [tenantStatus, setTenantStatus] = useState<TenantStatus>('idle');
  const [tenantError, setTenantError] = useState<string | null>(null);
  const [inactiveMessage, setInactiveMessage] = useState<string | null>(null);

  const isSuperAdminScope =
    profile?.role === 'SUPER_ADMIN' || location.pathname.startsWith('/super-admin');

  const isCampusRole =
    status === 'authenticated' &&
    profile !== null &&
    (profile.role === 'UNI_ADMIN' ||
      profile.role === 'STAFF' ||
      profile.role === 'CANTEEN_ADMIN');

  const profileTenantSlug = useMemo(() => {
    const raw = profile?.tenant_slug?.trim().toLowerCase() ?? '';
    return raw && isValidSlug(raw) ? raw : null;
  }, [profile?.tenant_slug]);

  useEffect(() => {
    if (isSuperAdminScope) {
      setTenantSlug(null);
      setActiveTenantSlug(null);
      applyCssThemeVariables(DEFAULT_SETTINGS.primary_color, DEFAULT_SETTINGS.secondary_color);
      return;
    }

    if (isCampusRole) {
      if (profileTenantSlug) {
        setTenantSlug(profileTenantSlug);
        setActiveTenantSlug(profileTenantSlug);
      }
      return;
    }

    setTenantSlug(subdomainSlug);
    setActiveTenantSlug(subdomainSlug);
  }, [isSuperAdminScope, isCampusRole, profileTenantSlug, subdomainSlug]);

  useEffect(() => {
    setTenantInactiveHandler((message) => {
      if (isSuperAdminScope) return;
      setTenantStatus('inactive');
      setInactiveMessage(
        message ?? 'This university tenant account is currently inactive or suspended.',
      );
    });
    return () => setTenantInactiveHandler(null);
  }, [isSuperAdminScope]);

  const refreshTenantSettings = useCallback(async () => {
    if (isSuperAdminScope) {
      setSettings(DEFAULT_SETTINGS);
      setTenantStatus('active');
      setTenantError(null);
      setInactiveMessage(null);
      applyCssThemeVariables(DEFAULT_SETTINGS.primary_color, DEFAULT_SETTINGS.secondary_color);
      return;
    }

    if (status === 'loading') {
      return;
    }

    if (status === 'tenant_inactive') {
      setTenantStatus('inactive');
      setTenantError(null);
      setInactiveMessage(
        tenantInactiveMessage ??
          'Your university tenant account is currently inactive or suspended.',
      );
      return;
    }

    const slugForRequest = isCampusRole ? profileTenantSlug : subdomainSlug;

    if (!isCampusRole && !slugForRequest) {
      setSettings(DEFAULT_SETTINGS);
      setTenantStatus('idle');
      setTenantError(null);
      setInactiveMessage(null);
      applyCssThemeVariables(DEFAULT_SETTINGS.primary_color, DEFAULT_SETTINGS.secondary_color);
      return;
    }

    if (isCampusRole && profileTenantSlug) {
      setActiveTenantSlug(profileTenantSlug);
    }

    setLoading(true);
    setTenantStatus('loading');
    setTenantError(null);
    try {
      const result = await getCurrentTenantSettings(slugForRequest, {
        skipUnauthorizedRedirect: !isCampusRole,
      });
      setSettings(result);
      applyCssThemeVariables(result.primary_color, result.secondary_color);
      const resolvedSlug =
        profileTenantSlug ??
        (result.slug && isValidSlug(result.slug.trim().toLowerCase())
          ? result.slug.trim().toLowerCase()
          : null);
      if (isCampusRole && resolvedSlug) {
        setTenantSlug(resolvedSlug);
        setActiveTenantSlug(resolvedSlug);
      }
      if (result.is_active === false || result.tenant_is_active === false) {
        setTenantStatus('inactive');
        setInactiveMessage(
          'This university tenant account is currently inactive or suspended.',
        );
      } else {
        setTenantStatus('active');
        setInactiveMessage(null);
      }
    } catch (err) {
      if (isTenantInactiveError(err)) {
        setTenantStatus('inactive');
        setInactiveMessage(err.message);
        setTenantError(null);
        return;
      }
      if (!isCampusRole) {
        setSettings(DEFAULT_SETTINGS);
        setTenantStatus('idle');
        setTenantError(null);
        applyCssThemeVariables(DEFAULT_SETTINGS.primary_color, DEFAULT_SETTINGS.secondary_color);
      } else {
        setTenantStatus('error');
        setTenantError(getErrorMessage(err, 'Failed to load university tenant settings.'));
      }
    } finally {
      setLoading(false);
    }
  }, [
    isSuperAdminScope,
    isCampusRole,
    profileTenantSlug,
    status,
    subdomainSlug,
    tenantInactiveMessage,
  ]);

  useEffect(() => {
    void refreshTenantSettings();
  }, [refreshTenantSettings]);

  const applySettings = useCallback(
    (next: TenantSettingsDto, slugOverride?: string | null) => {
      setSettings(next);
      if (!isSuperAdminScope) {
        applyCssThemeVariables(next.primary_color, next.secondary_color);
      }
      if (slugOverride && isValidSlug(slugOverride)) {
        setTenantSlug(slugOverride);
        setActiveTenantSlug(slugOverride);
      }
    },
    [isSuperAdminScope],
  );

  const isCampusBranded = useMemo(
    () =>
      !isSuperAdminScope &&
      (Boolean(tenantSlug) ||
        profile?.role === 'UNI_ADMIN' ||
        profile?.role === 'STAFF' ||
        profile?.role === 'CANTEEN_ADMIN'),
    [isSuperAdminScope, profile?.role, tenantSlug],
  );

  return (
    <TenantContext.Provider
      value={{
        tenantSlug: isSuperAdminScope ? null : tenantSlug,
        settings: isSuperAdminScope ? DEFAULT_SETTINGS : settings,
        loading,
        tenantStatus: isSuperAdminScope ? 'active' : tenantStatus,
        tenantError: isSuperAdminScope ? null : tenantError,
        inactiveMessage: isSuperAdminScope ? null : inactiveMessage,
        isCampusBranded,
        applySettings,
        refreshTenantSettings,
      }}
    >
      {children}
    </TenantContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTenant(): TenantContextValue {
  const ctx = useContext(TenantContext);
  if (!ctx) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return ctx;
}
