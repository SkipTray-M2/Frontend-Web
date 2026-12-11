import { ArrowLeft, LogIn, Smartphone } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { StatusIllustration } from '../components/graphics';
import { Button, Card, CardBody } from '../components/ui';
import { getHomePathForRole, useAuth } from '../core/auth';

export function ForbiddenPage() {
  const { status, profile, forbiddenReason, signOut, resetForbiddenState } = useAuth();
  const navigate = useNavigate();

  const isAuthenticatedMismatch = status === 'authenticated' && Boolean(profile);
  const homePath = profile ? getHomePathForRole(profile.role) : null;

  const handleUseDifferentAccount = async () => {
    if (isAuthenticatedMismatch) {
      await signOut();
    } else {
      resetForbiddenState();
    }
    navigate('/login', { replace: true });
  };

  const isRestrictedMobileRole = forbiddenReason === 'restricted_role';

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <Card className="w-full max-w-md">
        <CardBody className="p-8 text-center">
          <StatusIllustration variant="forbidden-403" />
          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-rose-600 tabular-nums">
            HTTP 403
          </p>
          <h1 className="mt-1 text-lg font-semibold text-slate-900">
            {isAuthenticatedMismatch ? '403 — Access Denied' : 'Access Restricted'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {isAuthenticatedMismatch && profile
              ? `Your signed-in role (${profile.role.replace('_', ' ')}) does not have permission to view this section. You remain signed in to your authorized portal.`
              : isRestrictedMobileRole
                ? 'Your account is registered as a Student, Teacher, or Guest account. The SkipTray web portal is available only for staff and administrators. Please use the SkipTray mobile app to access your account.'
                : 'Your account does not have permission to access the SkipTray web portal. Please contact your administrator.'}
          </p>
          {!isAuthenticatedMismatch && isRestrictedMobileRole && (
            <div className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-3.5 py-2.5 text-xs font-medium text-indigo-800">
              <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Please use the SkipTray mobile app to continue.</span>
            </div>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            {isAuthenticatedMismatch && homePath && (
              <Button
                variant="primary"
                onClick={() => navigate(homePath, { replace: true })}
                icon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
              >
                Return to My Portal
              </Button>
            )}
            <Button
              variant={isAuthenticatedMismatch && homePath ? 'secondary' : 'primary'}
              onClick={() => void handleUseDifferentAccount()}
              icon={<LogIn className="h-4 w-4" aria-hidden="true" />}
            >
              Back to Login
            </Button>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
