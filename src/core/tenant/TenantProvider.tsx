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
import { setActiveTenantSlug } from '../api';
import { useAuth } from '../auth';
import { isValidHexColor, isValidSlug } from '../utils/validators';

const DEFAULT_SETTINGS: TenantSettingsDto = {
  display_name: 'SkipTray Campus',
  logo_url: null,
  primary_color: '#4F46E5',
  timezone: 'Asia/Kolkata',
};

const STORAGE_KEY = 'skiptray_tenant_slug';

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

function applyCssThemeVariables(primaryColor: string): void {
  const tokens = deriveThemeTokens(primaryColor);
  const root = document.documentElement.style;
  root.setProperty('--color-primary', tokens.primary);
  root.setProperty('--color-primary-hover', tokens.hover);
  root.setProperty('--color-primary-soft', tokens.soft);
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

function resolveInitialSlug(search: string): string | null {
  const params = new URLSearchParams(search);
  const querySlug = params.get('tenant')?.trim().toLowerCase() ?? '';
  if (querySlug && isValidSlug(querySlug)) {
    try {
      sessionStorage.setItem(STORAGE_KEY, querySlug);
    } catch {
      // Ignore storage errors
    }
    return querySlug;
  }

  const subSlug = extractSubdomainSlug(window.location.hostname);
  if (subSlug) {
    return subSlug;
  }

  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored && isValidSlug(stored)) {
      return stored;
    }
  } catch {
    // Ignore storage errors
  }

  return null;
}

interface TenantContextValue {
  tenantSlug: string | null;
  settings: TenantSettingsDto;
  loading: boolean;
  isCampusBranded: boolean;
  applySettings: (next: TenantSettingsDto, slugOverride?: string | null) => void;
  refreshTenantSettings: () => Promise<void>;
}

const TenantContext = createContext<TenantContextValue | null>(null);

export function TenantProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { status, profile } = useAuth();

  const [tenantSlug, setTenantSlug] = useState<string | null>(() =>
    resolveInitialSlug(window.location.search),
  );
  const [settings, setSettings] = useState<TenantSettingsDto>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(false);

  const isSuperAdminScope =
    profile?.role === 'SUPER_ADMIN' || location.pathname.startsWith('/super-admin');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const querySlug = params.get('tenant')?.trim().toLowerCase() ?? '';
    if (querySlug && isValidSlug(querySlug)) {
      setTenantSlug(querySlug);
      try {
        sessionStorage.setItem(STORAGE_KEY, querySlug);
      } catch {
        // Ignore storage errors
      }
      return;
    }

    const subSlug = extractSubdomainSlug(window.location.hostname);
    if (subSlug) {
      setTenantSlug(subSlug);
    }
  }, [location.search]);

  useEffect(() => {
    if (isSuperAdminScope) {
      setActiveTenantSlug(null);
      applyCssThemeVariables(DEFAULT_SETTINGS.primary_color);
      return;
    }
    setActiveTenantSlug(tenantSlug);
  }, [isSuperAdminScope, tenantSlug]);

  const refreshTenantSettings = useCallback(async () => {
    if (isSuperAdminScope) {
      setSettings(DEFAULT_SETTINGS);
      applyCssThemeVariables(DEFAULT_SETTINGS.primary_color);
      return;
    }

    const isCampusRole =
      status === 'authenticated' &&
      profile !== null &&
      (profile.role === 'UNI_ADMIN' ||
        profile.role === 'STAFF' ||
        profile.role === 'CANTEEN_ADMIN');

    if (!isCampusRole && !tenantSlug) {
      setSettings(DEFAULT_SETTINGS);
      applyCssThemeVariables(DEFAULT_SETTINGS.primary_color);
      return;
    }

    setLoading(true);
    try {
      const result = await getCurrentTenantSettings(tenantSlug, {
        skipUnauthorizedRedirect: !isCampusRole,
      });
      setSettings(result);
      applyCssThemeVariables(result.primary_color);
      if (result.slug && isValidSlug(result.slug)) {
        setTenantSlug(result.slug);
        setActiveTenantSlug(result.slug);
        try {
          sessionStorage.setItem(STORAGE_KEY, result.slug);
        } catch {
          // Ignore storage errors
        }
      }
    } catch {
      // Keep default branding if unauthenticated or endpoint unavailable pre-login
      if (!isCampusRole) {
        setSettings(DEFAULT_SETTINGS);
        applyCssThemeVariables(DEFAULT_SETTINGS.primary_color);
      }
    } finally {
      setLoading(false);
    }
  }, [isSuperAdminScope, profile, status, tenantSlug]);

  useEffect(() => {
    void refreshTenantSettings();
  }, [refreshTenantSettings]);

  const applySettings = useCallback(
    (next: TenantSettingsDto, slugOverride?: string | null) => {
      setSettings(next);
      if (!isSuperAdminScope) {
        applyCssThemeVariables(next.primary_color);
      }
      if (slugOverride && isValidSlug(slugOverride)) {
        setTenantSlug(slugOverride);
        setActiveTenantSlug(slugOverride);
      }
    },
    [isSuperAdminScope],
  );

  const isCampusBranded = useMemo(
    () => !isSuperAdminScope && (Boolean(tenantSlug) || profile?.role === 'UNI_ADMIN' || profile?.role === 'STAFF' || profile?.role === 'CANTEEN_ADMIN'),
    [isSuperAdminScope, profile?.role, tenantSlug],
  );

  return (
    <TenantContext.Provider
      value={{
        tenantSlug: isSuperAdminScope ? null : tenantSlug,
        settings: isSuperAdminScope ? DEFAULT_SETTINGS : settings,
        loading,
        isCampusBranded,
        applySettings,
        refreshTenantSettings,
      }}
    >
      {children}
    </TenantContext.Provider>
  );
}

export function useTenant(): TenantContextValue {
  const ctx = useContext(TenantContext);
  if (!ctx) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return ctx;
}
