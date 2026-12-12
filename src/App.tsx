import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PortalShellSkeleton } from './components/ui';
import { getHomePathForRole, useAuth } from './core/auth';
import { useTenant } from './core/tenant';
import { CanteenAdminRoutes } from './modules/canteen-admin/routes';
import { StaffRoutes } from './modules/staff/routes';
import { SuperAdminRoutes } from './modules/super-admin/routes';
import { UniAdminRoutes } from './modules/uni-admin/routes';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { InactiveTenantPage } from './pages/InactiveTenantPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SetupPasswordPage } from './pages/SetupPasswordPage';

function PreserveSearchRedirect({ to }: { to: string }) {
  const location = useLocation();
  return <Navigate to={`${to}${location.search}`} replace />;
}

function RoleHomeRedirect() {
  const { status, isHydratingAuth, profile } = useAuth();
  const { tenantStatus } = useTenant();

  const isCampusLoading =
    status === 'authenticated' &&
    profile !== null &&
    profile.role !== 'SUPER_ADMIN' &&
    tenantStatus === 'loading';

  if (isHydratingAuth || status === 'loading' || isCampusLoading) {
    return <PortalShellSkeleton message="Loading SkipTray portal..." />;
  }

  if (
    status === 'tenant_inactive' ||
    (profile?.role !== 'SUPER_ADMIN' &&
      (profile?.tenant_is_active === false || tenantStatus === 'inactive'))
  ) {
    return <Navigate to="/inactive-tenant" replace />;
  }

  if (status === 'forbidden') {
    return <Navigate to="/403" replace />;
  }

  if (status !== 'authenticated' || !profile) {
    return <Navigate to="/login" replace />;
  }

  if (profile.must_change_password) {
    return <Navigate to="/setup-password" replace />;
  }

  const target = getHomePathForRole(profile.role);
  return <Navigate to={target ?? '/403'} replace />;
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<RoleHomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/setup-password" element={<SetupPasswordPage />} />
      <Route path="/inactive-tenant" element={<InactiveTenantPage />} />
      <Route path="/403" element={<ForbiddenPage />} />
      <Route path="/super-admin/*" element={<SuperAdminRoutes />} />
      <Route path="/uni-admin/*" element={<UniAdminRoutes />} />
      <Route path="/canteen-admin/*" element={<CanteenAdminRoutes />} />
      <Route path="/staff/*" element={<StaffRoutes />} />

      {/* Direct PRD path aliases preserving query parameters */}
      <Route path="/canteens" element={<PreserveSearchRedirect to="/uni-admin/canteens" />} />
      <Route path="/branding" element={<PreserveSearchRedirect to="/uni-admin/branding" />} />
      <Route path="/strikes" element={<PreserveSearchRedirect to="/uni-admin/strikes" />} />
      <Route path="/payments" element={<PreserveSearchRedirect to="/uni-admin/payments" />} />
      <Route path="/audit" element={<PreserveSearchRedirect to="/uni-admin/audit" />} />
      <Route path="/kitchen" element={<PreserveSearchRedirect to="/staff/kitchen" />} />
      <Route path="/handover" element={<PreserveSearchRedirect to="/staff/handover" />} />
      <Route path="/menu" element={<PreserveSearchRedirect to="/staff/menu" />} />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
