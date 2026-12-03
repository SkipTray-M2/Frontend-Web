import { Navigate, Route, Routes } from 'react-router-dom';
// TODO(staff agent): import your module route components here.
import { getHomePathForRole, ProtectedRoute, useAuth } from './core/auth';
import { SuperAdminRoutes } from './modules/super-admin/routes';
import { UniAdminRoutes } from './modules/uni-admin/routes';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SetupPasswordPage } from './pages/SetupPasswordPage';

function RoleHomeRedirect() {
  const { status, profile } = useAuth();

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  if (status === 'forbidden') {
    return <Navigate to="/403" replace />;
  }

  if (status !== 'authenticated' || !profile) {
    return <Navigate to="/login" replace />;
  }

  const target = getHomePathForRole(profile.role);
  return <Navigate to={target ?? '/403'} replace />;
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<RoleHomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/403" element={<ForbiddenPage />} />
      <Route
        path="/setup-password"
        element={
          <ProtectedRoute
            allowedRoles={['SUPER_ADMIN', 'UNI_ADMIN', 'STAFF']}
            allowPendingPasswordSetup
          >
            <SetupPasswordPage />
          </ProtectedRoute>
        }
      />
      <Route path="/super-admin/*" element={<SuperAdminRoutes />} />
      <Route path="/uni-admin/*" element={<UniAdminRoutes />} />
      {/* TODO(staff agent): Mount STAFF routes at /staff/* wrapped in <ProtectedRoute allowedRoles={['STAFF']}> */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
