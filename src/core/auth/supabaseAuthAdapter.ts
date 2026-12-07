import { getSupabaseClient } from '../supabase/client';
import type { AuthAdapter, AuthEvent, AuthSession } from './authAdapter';

function toAuthSession(session: {
  access_token: string;
  user: { id: string; email?: string };
} | null): AuthSession | null {
  if (!session) return null;
  return {
    access_token: session.access_token,
    user: {
      id: session.user.id,
      email: session.user.email,
    },
  };
}

export function createSupabaseAuthAdapter(): AuthAdapter {
  const supabase = getSupabaseClient();
  let cachedSession: AuthSession | null = null;
  let signOutInFlight: Promise<void> | null = null;

  return {
    async getSession() {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        throw new Error(error.message);
      }
      const mapped = toAuthSession(data.session);
      if (mapped) {
        cachedSession = mapped;
        return mapped;
      }
      return cachedSession;
    },

    async signInWithPassword(email: string, password: string) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.session) {
        throw new Error(error?.message ?? 'Invalid email or password.');
      }
      const mapped = toAuthSession(data.session);
      if (!mapped) {
        throw new Error('Authentication session could not be established.');
      }
      cachedSession = mapped;
      return mapped;
    },

    async signOut() {
      cachedSession = null;
      if (!signOutInFlight) {
        signOutInFlight = supabase.auth.signOut().then(() => undefined).finally(() => {
          signOutInFlight = null;
        });
      }
      await signOutInFlight;
    },

    onAuthStateChange(cb: (event: AuthEvent, session: AuthSession | null) => void) {
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          const mapped = toAuthSession(session);
          cachedSession = mapped;
          cb(event, mapped);
        } else if (event === 'SIGNED_OUT') {
          cachedSession = null;
          cb(event, null);
        }
      });
      return () => {
        data.subscription.unsubscribe();
      };
    },
  };
}
