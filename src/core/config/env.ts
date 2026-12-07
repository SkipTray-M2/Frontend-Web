export interface AppEnv {
  apiBaseUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  isMockMode: boolean;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isMockModeEnabled(): boolean {
  return import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true';
}

export function loadEnv(): AppEnv {
  const isMockMode = isMockModeEnabled();
  const rawApiBaseUrl = (
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

  if (!isMockMode) {
    const errors: string[] = [];
    if (!rawApiBaseUrl || !isValidHttpUrl(rawApiBaseUrl)) {
      errors.push('VITE_API_URL or VITE_API_BASE_URL must be a valid http(s) URL.');
    }
    if (!supabaseUrl || !isValidHttpUrl(supabaseUrl)) {
      errors.push('VITE_SUPABASE_URL must be a valid http(s) URL.');
    }
    if (!supabaseAnonKey) {
      errors.push('VITE_SUPABASE_ANON_KEY is required.');
    }
    if (errors.length > 0) {
      throw new Error(`Invalid environment configuration: ${errors.join(' ')}`);
    }
  }

  return {
    apiBaseUrl: rawApiBaseUrl || 'http://localhost:8000',
    supabaseUrl,
    supabaseAnonKey,
    isMockMode,
  };
}
