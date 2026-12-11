import { Navigate, useLocation } from 'react-router-dom';
import { Button, ErrorBanner, PortalShellSkeleton } from '../../components/ui';
import type { UserRole } from '../../types/enums';
import { useTenant } from '../tenant';
import { isSafeInternalRedirect } from '../utils/validators';
import { useAuth } from './AuthContext';

interface ProtectedRouteProps {
  allowedRoles: readonly UserRole[];
  allowPendingPasswordSetup?: boolean;
  children: React.ReactNode;
}

export function ProtectedRoute({
  allowedRoles,
  allowPendingPasswordSetup = false,
  children,
}: ProtectedRouteProps) {
  const { status, isHydratingAuth, profile, errorMessage, retryVerification } = useAuth();
  const { tenantStatus } = useTenant();
  const location = useLocation();

  const isCampusUser =
    status === 'authenticated' &&
    profile !== null &&
    profile.role !== 'SUPER_ADMIN';

  if (isHydratingAuth || status === 'loading' || (isCampusUser && tenantStatus === 'loading')) {
    return <PortalShellSkeleton message="Verifying operator session and university status..." />;
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <ErrorBanner
            title="Session Verification Failed"
            message={errorMessage ?? 'Unable to verify your platform session.'}
          />
          <div className="flex justify-end">
            <Button variant="primary" onClick={() => void retryVerification()}>
              Retry Verification
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (
    status === 'tenant_inactive' ||
    (profile?.role !== 'SUPER_ADMIN' &&
      (profile?.tenant_is_active === false || tenantStatus === 'inactive'))
  ) {
    return <Navigate to="/inactive-tenant" replace />;
  }

  if (status === 'forbidden') {
    return <Navigate to="/403" replace />;
  }

  if (status === 'unauthenticated' || !profile) {
    const fullPath = `${location.pathname}${location.search}`;
    const loginTarget = isSafeInternalRedirect(fullPath)
      ? `/login?redirect=${encodeURIComponent(fullPath)}`
      : '/login';
    return <Navigate to={loginTarget} replace />;
  }

  if (!allowedRoles.includes(profile.role)) {
    return <Navigate to="/403" replace />;
  }

  if (
    profile.must_change_password &&
    !allowPendingPasswordSetup &&
    location.pathname !== '/setup-password'
  ) {
    return <Navigate to="/setup-password" replace />;
  }

  return <>{children}</>;
}
