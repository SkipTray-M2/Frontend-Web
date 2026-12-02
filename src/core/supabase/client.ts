import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';
import { loadEnv } from '../config/env';

const memoryStore = new Map<string, string>();

const inMemoryStorage: SupportedStorage = {
  getItem: (key: string) => memoryStore.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memoryStore.set(key, value);
  },
  removeItem: (key: string) => {
    memoryStore.delete(key);
  },
};

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (cachedClient) return cachedClient;

  const env = loadEnv();
  if (env.isMockMode) {
    throw new Error('Supabase client must not be initialized in mock mode.');
  }

  cachedClient = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      storage: inMemoryStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  return cachedClient;
}
