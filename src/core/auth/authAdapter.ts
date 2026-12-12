import { loadEnv } from '../config/env';
import { createSupabaseAuthAdapter } from './supabaseAuthAdapter';

export interface AuthSession {
  access_token: string;
  user: {
    id: string;
    email?: string;
  };
}

export type AuthEvent = 'SIGNED_IN' | 'SIGNED_OUT' | 'TOKEN_REFRESHED';

export interface AuthAdapter {
  getSession(): Promise<AuthSession | null>;
  refreshSession?(): Promise<AuthSession | null>;
  signInWithPassword(email: string, password: string): Promise<AuthSession>;
  signOut(): Promise<void>;
  onAuthStateChange(
    cb: (event: AuthEvent, session: AuthSession | null) => void,
  ): () => void;
}

let cachedAdapterPromise: Promise<AuthAdapter> | null = null;

export async function getAuthAdapter(): Promise<AuthAdapter> {
  if (!cachedAdapterPromise) {
    const env = loadEnv();
    if (import.meta.env.DEV) {
      if (env.isMockMode) {
        cachedAdapterPromise = import('./mockAuthAdapter').then((mod) =>
          mod.createMockAuthAdapter(),
        );
        return cachedAdapterPromise;
      }
    }
    cachedAdapterPromise = Promise.resolve(createSupabaseAuthAdapter());
  }
  return cachedAdapterPromise;
}
