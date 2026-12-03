import { Lock } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SkipTrayLogo } from '../components/graphics';
import { Button, Card, CardBody, ErrorBanner } from '../components/ui';
import { getErrorMessage } from '../core/api';
import { getHomePathForRole, useAuth } from '../core/auth';
import { isSafeInternalRedirect } from '../core/utils/validators';

function resolvePostLoginDestination(roleHome: string, redirectParam: string | null): string {
  if (isSafeInternalRedirect(redirectParam) && redirectParam.startsWith(roleHome)) {
    return redirectParam;
  }
  return roleHome;
}

export function LoginPage() {
  const { status, profile, signIn, resetForbiddenState } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'forbidden') {
      resetForbiddenState();
    }
  }, [status, resetForbiddenState]);

  useEffect(() => {
    if (status === 'authenticated' && profile) {
      if (profile.must_change_password) {
        navigate('/setup-password', { replace: true });
        return;
      }
      const roleHome = getHomePathForRole(profile.role);
      if (!roleHome) {
        navigate('/403', { replace: true });
        return;
      }
      navigate(resolvePostLoginDestination(roleHome, searchParams.get('redirect')), {
        replace: true,
      });
    }
  }, [status, profile, navigate, searchParams]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (!email.trim() || !password) {
      setFormError('Enter your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const me = await signIn(email.trim(), password);
      if (!me) {
        return;
      }
      if (me.must_change_password) {
        navigate('/setup-password', { replace: true });
        return;
      }
      const roleHome = getHomePathForRole(me.role);
      if (!roleHome) {
        navigate('/403', { replace: true });
        return;
      }
      navigate(resolvePostLoginDestination(roleHome, searchParams.get('redirect')), {
        replace: true,
      });
    } catch (err) {
      setFormError(getErrorMessage(err, 'Unable to sign in. Please check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <SkipTrayLogo subtitle="Web Portal" />
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">
            Sign in to SkipTray
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Authorized access for Super Admin, University Admin, and Staff operators.
          </p>
        </div>

        <Card>
          <CardBody>
            <form onSubmit={handleSubmit} className="space-y-4">
              {formError && <ErrorBanner title="Sign-in Failed" message={formError} />}

              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@skiptray.com"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                icon={<Lock className="h-4 w-4" aria-hidden="true" />}
                className="w-full"
              >
                Sign In
              </Button>
            </form>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
