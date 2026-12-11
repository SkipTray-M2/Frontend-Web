import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getMe, refreshAuthSession } from '../../api/accountsApi';
import { useToast } from '../../components/ui';
import type { MeProfileDto } from '../../types/accounts';
import { AppApiError, getErrorMessage, setActiveTenantSlug, setUnauthorizedHandler } from '../api';
import { isSafeInternalRedirect, isValidSlug } from '../utils/validators';
import { getAuthAdapter } from './authAdapter';
import { isRestrictedWebRole, isWebPortalRole } from './roleRoutes';

export type ForbiddenReason = 'restricted_role' | 'unknown_role' | null;

export type AuthStatus =
  | 'loading'
  | 'authenticated'
  | 'unauthenticated'
  | 'forbidden'
  | 'error';

interface AuthContextValue {
  status: AuthStatus;
  isHydratingAuth: boolean;
  profile: MeProfileDto | null;
  errorMessage: string | null;
  forbiddenReason: ForbiddenReason;
  signIn: (email: string, password: string) => Promise<MeProfileDto | null>;
  signOut: () => Promise<void>;
  retryVerification: () => Promise<void>;
  refreshProfile: () => Promise<MeProfileDto | null>;
  resetForbiddenState: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { pushToast } = useToast();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [isHydratingAuth, setIsHydratingAuth] = useState(true);
  const [profile, setProfile] = useState<MeProfileDto | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [forbiddenReason, setForbiddenReason] = useState<ForbiddenReason>(null);

  const statusRef = useRef<AuthStatus>('loading');
  const isRoleGateSignOutRef = useRef(false);
  const unauthorizedInFlightRef = useRef(false);

  const updateStatus = useCallback((next: AuthStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const verifyCurrentSession = useCallback(
    async ({ shouldRefresh = false }: { shouldRefresh?: boolean } = {}): Promise<MeProfileDto | null> => {
      const authAdapter = await getAuthAdapter();
      const session = await authAdapter.getSession();
      if (!session) {
        setProfile(null);
        updateStatus('unauthenticated');
        return null;
      }

      if (shouldRefresh) {
        try {
          await refreshAuthSession();
        } catch (err) {
          if (err instanceof AppApiError && err.status === 401) {
            setActiveTenantSlug(null);
            setProfile(null);
            await authAdapter.signOut();
            updateStatus('unauthenticated');
            return null;
          }
          if (err instanceof AppApiError && err.status === 403) {
            isRoleGateSignOutRef.current = true;
            setActiveTenantSlug(null);
            updateStatus('forbidden');
            setProfile(null);
            await authAdapter.signOut();
            return null;
          }
        }
      }

      try {
        const me = await getMe(undefined, { skipUnauthorizedRedirect: true });
      if (!isWebPortalRole(me.role)) {
        isRoleGateSignOutRef.current = true;
        setActiveTenantSlug(null);
        setForbiddenReason(isRestrictedWebRole(me.role) ? 'restricted_role' : 'unknown_role');
        updateStatus('forbidden');
        setProfile(null);
        await authAdapter.signOut();
        return null;
      }
      if (me.role === 'SUPER_ADMIN') {
        setActiveTenantSlug(null);
      } else {
        const rawSlug = me.tenant_slug?.trim().toLowerCase() ?? '';
        const hasValidSlug = Boolean(rawSlug && isValidSlug(rawSlug));
        if (!me.tenant_id && !hasValidSlug) {
          setActiveTenantSlug(null);
          setProfile(null);
          await authAdapter.signOut();
          setErrorMessage(
            'Your account is not associated with a university tenant. Contact your administrator.',
          );
          updateStatus('error');
          return null;
        }
        if (hasValidSlug) {
          setActiveTenantSlug(rawSlug);
        }
      }
      setProfile(me);
      setErrorMessage(null);
      setForbiddenReason(null);
      updateStatus('authenticated');
      return me;
    } catch (err) {
      if (err instanceof AppApiError && err.status === 403) {
        isRoleGateSignOutRef.current = true;
        setActiveTenantSlug(null);
        setForbiddenReason('unknown_role');
        updateStatus('forbidden');
        setProfile(null);
        await authAdapter.signOut();
        return null;
      }
      if (err instanceof AppApiError && err.status === 401) {
        setActiveTenantSlug(null);
        setProfile(null);
        await authAdapter.signOut();
        updateStatus('unauthenticated');
        return null;
      }
      setProfile(null);
      setErrorMessage(getErrorMessage(err, 'Failed to verify operator session.'));
      updateStatus('error');
      return null;
    }
  }, [updateStatus]);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};

    (async () => {
      try {
        const authAdapter = await getAuthAdapter();
        if (!active) return;

        unsubscribe = authAdapter.onAuthStateChange((event) => {
          if (event === 'SIGNED_OUT') {
            if (statusRef.current === 'forbidden' || isRoleGateSignOutRef.current) {
              isRoleGateSignOutRef.current = false;
              setProfile(null);
              updateStatus('forbidden');
              return;
            }
            setProfile(null);
            updateStatus('unauthenticated');
          }
        });

        await verifyCurrentSession({ shouldRefresh: true });
      } catch (err) {
        if (!active) return;
        setProfile(null);
        setErrorMessage(getErrorMessage(err, 'Failed to initialize authentication.'));
        updateStatus('error');
      } finally {
        if (active) {
          setIsHydratingAuth(false);
        }
      }
    })();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [updateStatus, verifyCurrentSession]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (unauthorizedInFlightRef.current) return;
      unauthorizedInFlightRef.current = true;

      (async () => {
        try {
          const currentPath = window.location.pathname + window.location.search;
          const isAuthScreen =
            window.location.pathname === '/login' || window.location.pathname === '/403';

          const authAdapter = await getAuthAdapter();
          await authAdapter.signOut();
          setProfile(null);
          updateStatus('unauthenticated');

          if (!isAuthScreen) {
            pushToast('Your session has expired. Please sign in again.', 'error');
            const target = isSafeInternalRedirect(currentPath)
              ? `/login?redirect=${encodeURIComponent(currentPath)}`
              : '/login';
            window.history.replaceState(null, '', target);
          }
        } finally {
          unauthorizedInFlightRef.current = false;
        }
      })();
    });

    return () => setUnauthorizedHandler(null);
  }, [pushToast, updateStatus]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<MeProfileDto | null> => {
      setErrorMessage(null);
      const authAdapter = await getAuthAdapter();
      await authAdapter.signInWithPassword(email, password);
      return verifyCurrentSession();
    },
    [verifyCurrentSession],
  );

  const signOut = useCallback(async () => {
    isRoleGateSignOutRef.current = false;
    const authAdapter = await getAuthAdapter();
    await authAdapter.signOut();
    setProfile(null);
    setErrorMessage(null);
    setForbiddenReason(null);
    updateStatus('unauthenticated');
  }, [updateStatus]);

  const retryVerification = useCallback(async () => {
    updateStatus('loading');
    await verifyCurrentSession();
  }, [updateStatus, verifyCurrentSession]);

  const refreshProfile = useCallback(async (): Promise<MeProfileDto | null> => {
    return verifyCurrentSession();
  }, [verifyCurrentSession]);

  const resetForbiddenState = useCallback(() => {
    isRoleGateSignOutRef.current = false;
    setProfile(null);
    setErrorMessage(null);
    setForbiddenReason(null);
    updateStatus('unauthenticated');
  }, [updateStatus]);

  return (
    <AuthContext.Provider
      value={{
        status,
        isHydratingAuth,
        profile,
        errorMessage,
        forbiddenReason,
        signIn,
        signOut,
        retryVerification,
        refreshProfile,
        resetForbiddenState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
