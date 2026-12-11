import { LogIn, Smartphone, UtensilsCrossed } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { StatusIllustration } from '../components/graphics';
import { Button, Card, CardBody } from '../components/ui';
import { canAccessCustomerMenu, isRestrictedWebRole, useAuth } from '../core/auth';

export function ForbiddenPage() {
  const { status, profile, forbiddenReason, resetForbiddenState, signOut } = useAuth();
  const navigate = useNavigate();

  const handleUseDifferentAccount = async () => {
    if (status === 'authenticated') {
      await signOut();
    }
    resetForbiddenState();
    navigate('/login', { replace: true });
  };

  const isRestrictedMobileRole =
    forbiddenReason === 'restricted_role' || isRestrictedWebRole(profile?.role);
  const canViewCustomerMenu = status === 'authenticated' && canAccessCustomerMenu(profile?.role);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <Card className="w-full max-w-md">
        <CardBody className="p-8 text-center">
          <StatusIllustration variant="forbidden-403" />
          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-rose-600 tabular-nums">
            HTTP 403
          </p>
          <h1 className="mt-1 text-lg font-semibold text-slate-900">Access Restricted</h1>
          <p className="mt-2 text-sm text-slate-600">
            {isRestrictedMobileRole
              ? 'Your account is registered as a Student, Teacher, or Guest account. The SkipTray operator portal is available only for staff and administrators. You can browse the campus Web Menu or use the SkipTray mobile app.'
              : 'Your account does not have permission to access this SkipTray portal. Please contact your administrator.'}
          </p>
          {isRestrictedMobileRole && (
            <div className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-3.5 py-2.5 text-xs font-medium text-indigo-800">
              <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Please use the SkipTray mobile app or Web Menu to continue.</span>
            </div>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            {canViewCustomerMenu && (
              <Button
                variant="secondary"
                onClick={() => navigate('/menu', { replace: true })}
                icon={<UtensilsCrossed className="h-4 w-4" aria-hidden="true" />}
              >
                Browse Campus Menu
              </Button>
            )}
            <Button
              variant="primary"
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
