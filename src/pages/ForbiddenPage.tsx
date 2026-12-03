import { LogIn } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { StatusIllustration } from '../components/graphics';
import { Button, Card, CardBody } from '../components/ui';
import { useAuth } from '../core/auth';

export function ForbiddenPage() {
  const { resetForbiddenState } = useAuth();
  const navigate = useNavigate();

  const handleUseDifferentAccount = () => {
    resetForbiddenState();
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
            403 — Web Portal Access Restricted
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your account does not have permission to access this SkipTray web console. Students and
            Teachers should sign in on the SkipTray Mobile App; active web sessions have been signed
            out.
          </p>
          <div className="mt-6 flex justify-center">
            <Button
              variant="primary"
              onClick={handleUseDifferentAccount}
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
