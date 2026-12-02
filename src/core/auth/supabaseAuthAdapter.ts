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

  return {
    async getSession() {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        throw new Error(error.message);
      }
      return toAuthSession(data.session);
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
      await supabase.auth.signOut();
    },

    onAuthStateChange(cb: (event: AuthEvent, session: AuthSession | null) => void) {
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED') {
          cb(event, toAuthSession(session));
        }
      });
      return () => {
        data.subscription.unsubscribe();
      };
    },
  };
}
