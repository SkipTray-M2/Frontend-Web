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
import type { MeProfileDto } from '../../types/accounts';
import type { TenantSettingsDto } from '../../types/tenants';
import { setActiveTenantSlug } from '../api';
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

function hydrateSettingsFromProfile(profile: MeProfileDto): TenantSettingsDto {
  const source = profile.tenant_settings ?? profile.branding ?? profile;
  const displayName = source.display_name?.trim() || DEFAULT_SETTINGS.display_name;
  const primaryColor =
    source.primary_color && isValidHexColor(source.primary_color)
      ? source.primary_color.toUpperCase()
      : DEFAULT_SETTINGS.primary_color;
  const secondaryColor =
    source.secondary_color && isValidHexColor(source.secondary_color)
      ? source.secondary_color.toUpperCase()
      : DEFAULT_SETTINGS.secondary_color;

  return {
    display_name: displayName,
    logo_url: source.logo_url ?? DEFAULT_SETTINGS.logo_url,
    primary_color: primaryColor,
    secondary_color: secondaryColor,
    timezone: source.timezone?.trim() || DEFAULT_SETTINGS.timezone,
  };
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
  const { status, profile, refreshProfile } = useAuth();

  const [tenantSlug, setTenantSlug] = useState<string | null>(null);
  const [settings, setSettings] = useState<TenantSettingsDto>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(false);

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
    if (isSuperAdminScope || !isCampusRole || !profile) {
      setTenantSlug(null);
      setActiveTenantSlug(null);
      setSettings(DEFAULT_SETTINGS);
      applyCssThemeVariables(DEFAULT_SETTINGS.primary_color, DEFAULT_SETTINGS.secondary_color);
      return;
    }

    const hydrated = hydrateSettingsFromProfile(profile);
    setSettings(hydrated);
    applyCssThemeVariables(hydrated.primary_color, hydrated.secondary_color);
    setTenantSlug(profileTenantSlug);
    setActiveTenantSlug(profileTenantSlug);
  }, [isSuperAdminScope, isCampusRole, profile, profileTenantSlug]);

  const refreshTenantSettings = useCallback(async () => {
    if (isSuperAdminScope || !isCampusRole) {
      setSettings(DEFAULT_SETTINGS);
      applyCssThemeVariables(DEFAULT_SETTINGS.primary_color, DEFAULT_SETTINGS.secondary_color);
      return;
    }

    setLoading(true);
    try {
      const latestProfile = await refreshProfile();
      if (latestProfile) {
        const hydrated = hydrateSettingsFromProfile(latestProfile);
        setSettings(hydrated);
        applyCssThemeVariables(hydrated.primary_color, hydrated.secondary_color);
      }
    } finally {
      setLoading(false);
    }
  }, [isSuperAdminScope, isCampusRole, refreshProfile]);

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
