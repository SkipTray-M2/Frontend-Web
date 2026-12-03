import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getCurrentTenantSettings } from '../../../api/tenantsApi';
import { getErrorMessage } from '../../../core/api';
import {
  computeTenantThemeVars,
  resolveTenantSlug,
  type TenantThemeCssVars,
} from '../../../core/tenant/tenantResolution';
import type { CurrentTenantSettingsDto } from '../../../types/tenants';

const DEFAULT_SETTINGS: CurrentTenantSettingsDto = {
  display_name: 'University Governance',
  logo_url: null,
  primary_color: '#4F46E5',
  timezone: 'Asia/Kolkata',
};

interface UniAdminThemeContextValue {
  settings: CurrentTenantSettingsDto;
  tenantSlug: string | null;
  loading: boolean;
  error: string | null;
  reloadSettings: () => Promise<void>;
  applySettings: (next: CurrentTenantSettingsDto) => void;
}

const UniAdminThemeContext = createContext<UniAdminThemeContextValue | null>(null);

const CSS_VAR_KEYS: (keyof TenantThemeCssVars)[] = [
  '--tenant-primary',
  '--tenant-primary-hover',
  '--tenant-primary-soft',
  '--tenant-primary-border',
  '--tenant-primary-fg',
  '--tenant-primary-text',
];

export function UniAdminThemeProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<CurrentTenantSettingsDto>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const urlSlug = useMemo(() => resolveTenantSlug(), []);
  const effectiveSlug = settings.slug ?? urlSlug;

  const loadSettings = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCurrentTenantSettings(signal);
      setSettings(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(getErrorMessage(err, 'Failed to load university branding settings.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadSettings(controller.signal);
    return () => controller.abort();
  }, [loadSettings]);

  const themeVars = useMemo(
    () => computeTenantThemeVars(settings.primary_color),
    [settings.primary_color],
  );

  useEffect(() => {
    const rootStyle = document.documentElement.style;
    for (const key of CSS_VAR_KEYS) {
      rootStyle.setProperty(key, themeVars[key]);
    }
    return () => {
      for (const key of CSS_VAR_KEYS) {
        rootStyle.removeProperty(key);
      }
    };
  }, [themeVars]);

  const applySettings = useCallback((next: CurrentTenantSettingsDto) => {
    setSettings((prev) => ({
      ...prev,
      ...next,
    }));
  }, []);

  const reloadSettings = useCallback(async () => {
    await loadSettings();
  }, [loadSettings]);

  return (
    <UniAdminThemeContext.Provider
      value={{
        settings,
        tenantSlug: effectiveSlug,
        loading,
        error,
        reloadSettings,
        applySettings,
      }}
    >
      {children}
    </UniAdminThemeContext.Provider>
  );
}

export function useUniAdminTheme(): UniAdminThemeContextValue {
  const ctx = useContext(UniAdminThemeContext);
  if (!ctx) {
    throw new Error('useUniAdminTheme must be used within a UniAdminThemeProvider');
  }
  return ctx;
}
