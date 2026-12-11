import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../../core/auth';
import { AppShell } from '../../core/layout/AppShell';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { BrandingPage } from './pages/BrandingPage';
import { CanteensPage } from './pages/CanteensPage';
import { PaymentsLedgerPage } from './pages/PaymentsLedgerPage';
import { StrikesPage } from './pages/StrikesPage';
import { UniAuditPage } from './pages/UniAuditPage';
import { UsersPage } from './pages/UsersPage';

export function UniAdminRoutes() {
  return (
    <ProtectedRoute allowedRoles={['UNI_ADMIN']}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="canteens" replace />} />
          <Route path="canteens" element={<CanteensPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="branding" element={<BrandingPage />} />
          <Route path="strikes" element={<StrikesPage />} />
          <Route path="payments" element={<PaymentsLedgerPage />} />
          <Route path="audit" element={<UniAuditPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </ProtectedRoute>
  );
}
