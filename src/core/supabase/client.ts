import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';
import { loadEnv } from '../config/env';

const memoryStore = new Map<string, string>();

const fallbackMemoryStorage: SupportedStorage = {
  getItem: (key: string) => memoryStore.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memoryStore.set(key, value);
  },
  removeItem: (key: string) => {
    memoryStore.delete(key);
  },
};

function getPersistentStorage(): SupportedStorage {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const testKey = '__skiptray_storage_test__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return window.localStorage;
    } catch {
      return fallbackMemoryStorage;
    }
  }
  return fallbackMemoryStorage;
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (cachedClient) return cachedClient;

  const env = loadEnv();
  if (env.isMockMode) {
    throw new Error('Supabase client must not be initialized in mock mode.');
  }

  cachedClient = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      storage: getPersistentStorage(),
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return cachedClient;
}
