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
  let signOutInFlight: Promise<void> | null = null;
  let refreshInFlight: Promise<AuthSession | null> | null = null;

  return {
    async getSession() {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        throw new Error(error.message);
      }
      return toAuthSession(data.session);
    },

    async refreshSession() {
      if (!refreshInFlight) {
        refreshInFlight = supabase.auth
          .refreshSession()
          .then(({ data, error }) => {
            if (error) {
              return null;
            }
            return toAuthSession(data.session);
          })
          .finally(() => {
            refreshInFlight = null;
          });
      }
      return refreshInFlight;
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
      return mapped;
    },

    async signOut() {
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
          cb(event, toAuthSession(session));
        } else if (event === 'SIGNED_OUT') {
          cb(event, null);
        }
      });
      return () => {
        data.subscription.unsubscribe();
      };
    },
  };
}
