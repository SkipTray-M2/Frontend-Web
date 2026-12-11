import { Eye, EyeOff, Lock } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SkipTrayLogo } from '../components/graphics';
import { Button, Card, CardBody, ErrorBanner } from '../components/ui';
import { getErrorMessage } from '../core/api';
import { getHomePathForRole, useAuth } from '../core/auth';
import { isMockModeEnabled } from '../core/config/env';
import { useTenant } from '../core/tenant';
import { formatTenantDomain } from '../core/utils/formatters';
import { isSafeHttpUrl, isSafeInternalRedirect } from '../core/utils/validators';

function resolvePostLoginDestination(roleHome: string, redirectParam: string | null): string {
  if (isSafeInternalRedirect(redirectParam) && redirectParam.startsWith(roleHome)) {
    return redirectParam;
  }
  return roleHome;
}

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', email: 'superadmin@skiptray.com' },
  { label: 'Uni Admin (RVCE)', email: 'uniadmin@rvce.edu' },
  { label: 'Kitchen Staff', email: 'staff@rvce.edu' },
  { label: 'Canteen Admin', email: 'canteenadmin@rvce.edu' },
  { label: 'First-Login Staff', email: 'newstaff@rvce.edu' },
  { label: 'Student (403 Gate)', email: 'student@rvce.edu' },
] as const;

export function LoginPage() {
  const { status, profile, errorMessage, signIn } = useAuth();
  const { settings, tenantSlug, isCampusBranded } = useTenant();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const showDemoAccounts = isMockModeEnabled();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'forbidden') {
      navigate('/403', { replace: true });
    }
  }, [status, navigate]);

  useEffect(() => {
    if (status === 'tenant_inactive') {
      navigate('/inactive-tenant', { replace: true });
      return;
    }
    if (status === 'authenticated' && profile) {
      if (profile.tenant_is_active === false && profile.role !== 'SUPER_ADMIN') {
        navigate('/inactive-tenant', { replace: true });
        return;
      }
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
      if (me.tenant_is_active === false && me.role !== 'SUPER_ADMIN') {
        navigate('/inactive-tenant', { replace: true });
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
          {isCampusBranded && isSafeHttpUrl(settings.logo_url) ? (
            <img
              src={settings.logo_url!}
              alt={settings.display_name}
              className="h-12 w-12 rounded-xl border border-slate-200 bg-white object-contain p-1 shadow-xs"
            />
          ) : (
            <SkipTrayLogo
              subtitle={isCampusBranded ? settings.display_name : 'Web Portal'}
            />
          )}
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">
            {isCampusBranded ? `Sign in to ${settings.display_name}` : 'Sign in to SkipTray'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {tenantSlug
              ? `Campus Portal (${formatTenantDomain(tenantSlug)}) · University Admin & Kitchen Staff`
              : 'Authorized access for Super Admin, University Admin, and Kitchen/Counter Staff.'}
          </p>
        </div>

        <Card>
          <CardBody>
            <form onSubmit={handleSubmit} className="space-y-4">
              {status === 'error' && errorMessage && !formError && (
                <ErrorBanner title="Configuration / Session Error" message={errorMessage} />
              )}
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
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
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

        {showDemoAccounts && (
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Local Mock Accounts (password: any 4+ chars)
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('Demo@1234');
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
