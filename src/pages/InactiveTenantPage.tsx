import { Building2, LogOut, Mail, PauseCircle, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { SkipTrayLogo } from '../components/graphics';
import { Button, Card, CardBody, StatusPill } from '../components/ui';
import { getHomePathForRole, useAuth } from '../core/auth';
import { useTenant } from '../core/tenant';
import { formatTenantDomain } from '../core/utils/formatters';

export function InactiveTenantPage() {
  const { status, profile, tenantInactiveMessage, retryVerification, signOut } = useAuth();
  const { settings, tenantSlug, tenantStatus, inactiveMessage, refreshTenantSettings } = useTenant();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);

  const isTenantInactive =
    status === 'tenant_inactive' ||
    (profile?.role !== 'SUPER_ADMIN' && tenantStatus === 'inactive');

  useEffect(() => {
    if (
      status === 'authenticated' &&
      profile &&
      tenantStatus === 'active' &&
      profile.tenant_is_active !== false
    ) {
      const target = getHomePathForRole(profile.role);
      if (target) {
        navigate(target, { replace: true });
      }
    }
  }, [status, profile, tenantStatus, navigate]);

  if (status === 'unauthenticated' && tenantStatus !== 'inactive') {
    return <Navigate to="/login" replace />;
  }

  if (status === 'authenticated' && profile?.role === 'SUPER_ADMIN') {
    return <Navigate to="/super-admin" replace />;
  }

  if (status === 'authenticated' && profile && tenantStatus === 'active' && !isTenantInactive) {
    return <Navigate to={getHomePathForRole(profile.role) ?? '/403'} replace />;
  }

  const displayName =
    profile?.tenant_name || settings.display_name || tenantSlug || 'Your University';
  const domainLabel = tenantSlug ? formatTenantDomain(tenantSlug) : null;
  const reasonText =
    inactiveMessage ||
    tenantInactiveMessage ||
    'Your university tenant account is currently inactive or suspended.';

  const handleRetryCheck = async () => {
    setChecking(true);
    try {
      await retryVerification();
      await refreshTenantSettings();
    } finally {
      setChecking(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex flex-col items-center text-center">
          <SkipTrayLogo subtitle={displayName} />
        </div>

        <Card>
          <CardBody className="space-y-5 p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-600">
              <PauseCircle className="h-7 w-7" aria-hidden="true" />
            </div>

            <div className="space-y-2">
              <div className="flex justify-center">
                <StatusPill label="TENANT ACCOUNT INACTIVE" tone="amber" />
              </div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                University Portal Currently Inactive
              </h1>
              <p className="text-sm text-slate-600">{reasonText}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-xs text-slate-700">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <Building2 className="h-4 w-4 text-slate-500" aria-hidden="true" />
                <span>{displayName}</span>
                {domainLabel && (
                  <span className="font-mono font-normal text-slate-500">({domainLabel})</span>
                )}
              </div>
              <p className="mt-2 leading-relaxed text-slate-600">
                Access to campus kitchens, canteen governance, and counter operations is paused while
                this university tenant is inactive or suspended. Your login credentials have not
                expired — operations will resume automatically once reactivated.
              </p>
              <div className="mt-3 flex items-center gap-2 border-t border-slate-200 pt-3 text-slate-700">
                <Mail className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                <span>
                  Please contact your <strong>University Administrator</strong> or{' '}
                  <strong>SkipTray Platform Support</strong> (
                  <a
                    href="mailto:support@skiptray.com"
                    className="font-medium text-[var(--color-primary)] hover:underline"
                  >
                    support@skiptray.com
                  </a>
                  ) to restore access.
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Button
                variant="primary"
                loading={checking}
                onClick={() => void handleRetryCheck()}
                icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
              >
                Check Status Again
              </Button>
              <Button
                variant="secondary"
                disabled={checking}
                onClick={() => void handleSignOut()}
                icon={<LogOut className="h-4 w-4" aria-hidden="true" />}
              >
                Sign Out
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
