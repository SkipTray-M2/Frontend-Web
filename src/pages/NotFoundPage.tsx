import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { StatusIllustration } from '../components/graphics';
import { Button, Card, CardBody } from '../components/ui';
import { getHomePathForRole, useAuth } from '../core/auth';

export function NotFoundPage() {
  const { status, profile } = useAuth();
  const navigate = useNavigate();

  const targetPath =
    status === 'authenticated' && profile
      ? (getHomePathForRole(profile.role) ?? '/login')
      : '/login';

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <Card className="w-full max-w-md">
        <CardBody className="p-8 text-center">
          <StatusIllustration variant="not-found-404" />
          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-indigo-600 tabular-nums">
            HTTP 404
          </p>
          <h1 className="mt-1 text-lg font-semibold text-slate-900">Page Not Found</h1>
          <p className="mt-2 text-sm text-slate-600">
            The requested route does not exist on this portal.
          </p>
          <div className="mt-6 flex justify-center">
            <Button
              variant="primary"
              onClick={() => navigate(targetPath, { replace: true })}
              icon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
            >
              {status === 'authenticated' ? 'Return to Portal' : 'Go to Sign In'}
            </Button>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
