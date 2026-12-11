import { Eye, EyeOff, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { completePasswordSetup } from '../api/accountsApi';
import { SkipTrayLogo } from '../components/graphics';
import { Button, Card, CardBody, ErrorBanner, PortalShellSkeleton, useToast } from '../components/ui';
import { getErrorMessage } from '../core/api';
import { getHomePathForRole, useAuth } from '../core/auth';
import { useTenant } from '../core/tenant';

export function SetupPasswordPage() {
  const { status, profile, refreshProfile, signOut } = useAuth();
  const { settings, tenantStatus, isCampusBranded } = useTenant();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'tenant_inactive' || (profile?.role !== 'SUPER_ADMIN' && tenantStatus === 'inactive')) {
      navigate('/inactive-tenant', { replace: true });
      return;
    }
    if (status === 'authenticated' && profile && !profile.must_change_password) {
      const target = getHomePathForRole(profile.role) ?? '/403';
      navigate(target, { replace: true });
    }
  }, [status, profile, tenantStatus, navigate]);

  if (status === 'loading' || (status === 'authenticated' && profile?.role !== 'SUPER_ADMIN' && tenantStatus === 'loading')) {
    return <PortalShellSkeleton message="Checking account security status..." />;
  }

  if (status === 'tenant_inactive' || (profile?.role !== 'SUPER_ADMIN' && tenantStatus === 'inactive')) {
    return <Navigate to="/inactive-tenant" replace />;
  }

  if (status === 'unauthenticated' || !profile) {
    return <Navigate to="/login" replace />;
  }

  if (!profile.must_change_password) {
    return <Navigate to={getHomePathForRole(profile.role) ?? '/403'} replace />;
  }

  const hasMinLength = newPassword.length >= 8;
  const hasUpperAndLower = /[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword);
  const hasDigitOrSymbol = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!hasMinLength) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (!hasUpperAndLower || !hasDigitOrSymbol) {
      setError(
        'Include uppercase, lowercase, and at least one number or symbol for account security.',
      );
      return;
    }
    if (!passwordsMatch) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await completePasswordSetup({ new_password: newPassword });
      const updated = await refreshProfile();
      pushToast('Password updated. Welcome to SkipTray!', 'success');
      const target = getHomePathForRole(updated?.role ?? profile.role) ?? '/403';
      navigate(target, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update your password. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <SkipTrayLogo subtitle={isCampusBranded ? settings.display_name : 'Account Security'} />
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            First-Login Password Setup Required
          </div>
          <h1 className="mt-3 text-xl font-semibold tracking-tight text-slate-900">
            Set Your Permanent Password
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Signed in as <span className="font-medium text-slate-700">{profile.name}</span> (
            {profile.role.replace('_', ' ')}). Replace your temporary password to continue.
          </p>
        </div>

        <Card>
          <CardBody>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <ErrorBanner title="Password Setup Failed" message={error} />}

              <div>
                <label
                  htmlFor="setup-new-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  New Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="setup-new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white pr-10 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="setup-confirm-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Confirm New Password
                </label>
                <input
                  id="setup-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
                />
              </div>

              <ul className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                <li className={hasMinLength ? 'text-emerald-700' : ''}>
                  {hasMinLength ? '✓' : '•'} At least 8 characters
                </li>
                <li className={hasUpperAndLower ? 'text-emerald-700' : ''}>
                  {hasUpperAndLower ? '✓' : '•'} Uppercase and lowercase letters
                </li>
                <li className={hasDigitOrSymbol ? 'text-emerald-700' : ''}>
                  {hasDigitOrSymbol ? '✓' : '•'} At least one number or special character
                </li>
                <li className={passwordsMatch ? 'text-emerald-700' : ''}>
                  {passwordsMatch ? '✓' : '•'} Passwords match
                </li>
              </ul>

              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                icon={<KeyRound className="h-4 w-4" aria-hidden="true" />}
                className="w-full"
              >
                Save Password & Continue
              </Button>
            </form>
          </CardBody>
        </Card>

        <div className="flex justify-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleSignOut()}
            icon={<LogOut className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Sign out and switch account
          </Button>
        </div>
      </div>
    </div>
  );
}
