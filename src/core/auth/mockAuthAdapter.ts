import type { AuthAdapter, AuthEvent, AuthSession } from './authAdapter';

let currentSession: AuthSession | null = null;
const listeners = new Set<(event: AuthEvent, session: AuthSession | null) => void>();

function emit(event: AuthEvent, session: AuthSession | null) {
  listeners.forEach((cb) => cb(event, session));
}

export function createMockAuthAdapter(): AuthAdapter {
  return {
    async getSession() {
      return currentSession;
    },

    async signInWithPassword(email: string, password: string) {
      const normalized = email.trim().toLowerCase();
      if (!normalized || password.length < 4) {
        throw new Error('Invalid email or password.');
      }
      if (normalized === 'uniadmin@rvce.edu') {
        currentSession = {
          access_token: 'mock-uni-admin-token',
          user: { id: '22222222-2222-4222-8222-222222222222', email: normalized },
        };
      } else if (normalized === 'staff@rvce.edu') {
        currentSession = {
          access_token: 'mock-staff-token',
          user: { id: '55555555-5555-4555-8555-555555555551', email: normalized },
        };
      } else if (normalized === 'canteenadmin@rvce.edu') {
        currentSession = {
          access_token: 'mock-canteen-admin-token',
          user: { id: '44444444-4444-4444-8444-444444444441', email: normalized },
        };
      } else if (normalized === 'newstaff@rvce.edu') {
        currentSession = {
          access_token: 'mock-new-staff-token',
          user: { id: '55555555-5555-4555-8555-555555555599', email: normalized },
        };
      } else if (normalized === 'student@rvce.edu') {
        currentSession = {
          access_token: 'mock-student-token',
          user: { id: '66666666-6666-4666-8666-666666666661', email: normalized },
        };
      } else if (normalized === 'expired@skiptray.com') {
        currentSession = {
          access_token: 'mock-expired-token',
          user: { id: '33333333-3333-4333-8333-333333333333', email: normalized },
        };
      } else {
        currentSession = {
          access_token: 'mock-super-admin-token',
          user: { id: '11111111-1111-4111-8111-111111111111', email: normalized },
        };
      }
      emit('SIGNED_IN', currentSession);
      return currentSession;
    },

    async signOut() {
      currentSession = null;
      emit('SIGNED_OUT', null);
    },

    onAuthStateChange(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
  };
}
