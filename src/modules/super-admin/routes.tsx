import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../../core/auth';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { PhoneAccessGate } from './components/PhoneAccessGate';
import { SuperAdminLayout } from './layouts/SuperAdminLayout';
import { AdminsPage } from './pages/AdminsPage';
import { AuditPage } from './pages/AuditPage';
import { OverviewPage } from './pages/OverviewPage';
import { TenantsPage } from './pages/TenantsPage';

export function SuperAdminRoutes() {
  return (
    <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
      <PhoneAccessGate>
        <Routes>
          <Route element={<SuperAdminLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="tenants" element={<TenantsPage />} />
            <Route path="admins" element={<AdminsPage />} />
            <Route path="audit" element={<AuditPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </PhoneAccessGate>
    </ProtectedRoute>
  );
}
