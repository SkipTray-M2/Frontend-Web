import { Navigate, Route, Routes } from 'react-router-dom';
// TODO(uni-admin / staff agents): import ProtectedRoute from './core/auth' and your module route components here.
import { getHomePathForRole, useAuth } from './core/auth';
import { SuperAdminRoutes } from './modules/super-admin/routes';
import { ForbiddenPage } from './pages/ForbiddenPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';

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
      <Route path="/super-admin/*" element={<SuperAdminRoutes />} />
      {/* TODO(uni-admin agent): Mount UNI_ADMIN routes at /uni-admin/* wrapped in <ProtectedRoute allowedRoles={['UNI_ADMIN']}> */}
      {/* TODO(staff agent): Mount STAFF routes at /staff/* wrapped in <ProtectedRoute allowedRoles={['STAFF']}> */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
