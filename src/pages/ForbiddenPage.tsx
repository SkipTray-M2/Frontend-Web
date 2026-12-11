import { ArrowLeft, LogIn } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { StatusIllustration } from '../components/graphics';
import { Button, Card, CardBody } from '../components/ui';
import { getHomePathForRole, useAuth } from '../core/auth';

export function ForbiddenPage() {
  const { status, profile, signOut, resetForbiddenState } = useAuth();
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

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <Card className="w-full max-w-md">
        <CardBody className="p-8 text-center">
          <StatusIllustration variant="forbidden-403" />
          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-rose-600 tabular-nums">
            HTTP 403
          </p>
          <h1 className="mt-1 text-lg font-semibold text-slate-900">
            {isAuthenticatedMismatch
              ? '403 — Access Denied'
              : '403 — Web Portal Access Restricted'}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {isAuthenticatedMismatch && profile
              ? `Your signed-in role (${profile.role.replace('_', ' ')}) does not have permission to view this section. You remain signed in to your authorized portal.`
              : 'Your account does not have permission to access this SkipTray web console. Students and Teachers should sign in on the SkipTray Mobile App; active web sessions have been signed out.'}
          </p>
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
              Sign in with a different account
            </Button>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
