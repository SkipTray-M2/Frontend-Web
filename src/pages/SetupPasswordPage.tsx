import { KeyRound, LogOut, ShieldAlert } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { changePassword } from '../api/accountsApi';
import { SkipTrayLogo } from '../components/graphics';
import { Button, Card, CardBody, ErrorBanner, useToast } from '../components/ui';
import { getErrorMessage } from '../core/api';
import { getHomePathForRole, useAuth } from '../core/auth';

export function SetupPasswordPage() {
  const { profile, refreshProfile, signOut } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile && !profile.must_change_password) {
      const home = getHomePathForRole(profile.role);
      navigate(home ?? '/403', { replace: true });
    }
  }, [profile, navigate]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Re-enter both fields.');
      return;
    }

    setSubmitting(true);
    try {
      await changePassword({ new_password: newPassword });
      const updated = await refreshProfile();
      pushToast('Password updated. Welcome to SkipTray.', 'success');
      const home = updated ? getHomePathForRole(updated.role) : '/uni-admin';
      navigate(home ?? '/uni-admin', { replace: true });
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
          <SkipTrayLogo subtitle="First-Login Security" />
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">
            Update Your Temporary Password
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            For security, you must set a permanent password before accessing the portal.
          </p>
        </div>

        <Card>
          <CardBody>
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <div>
                <p className="font-medium">Action Required</p>
                <p className="mt-0.5 text-amber-800">
                  Signed in as <span className="font-medium">{profile?.email ?? profile?.name}</span>.
                  Portal navigation remains locked until your password is updated.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <ErrorBanner title="Password Setup Failed" message={error} />}

              <div>
                <label htmlFor="setup-new-password" className="block text-xs font-medium text-slate-700">
                  New Password
                </label>
                <input
                  id="setup-new-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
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
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  loading={submitting}
                  icon={<KeyRound className="h-4 w-4" aria-hidden="true" />}
                  className="w-full"
                >
                  Save Password & Continue
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={submitting}
                  onClick={() => void handleSignOut()}
                  icon={<LogOut className="h-3.5 w-3.5" aria-hidden="true" />}
                  className="w-full"
                >
                  Sign Out
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
