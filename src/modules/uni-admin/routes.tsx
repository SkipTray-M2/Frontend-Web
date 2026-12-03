import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../../core/auth';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { UniAdminThemeProvider } from './context/UniAdminThemeContext';
import { UniAdminLayout } from './layouts/UniAdminLayout';
import { AuditPage } from './pages/AuditPage';
import { BrandingPage } from './pages/BrandingPage';
import { CanteensPage } from './pages/CanteensPage';
import { StrikesPage } from './pages/StrikesPage';

export function UniAdminRoutes() {
  return (
    <ProtectedRoute allowedRoles={['UNI_ADMIN']}>
      <UniAdminThemeProvider>
        <Routes>
          <Route element={<UniAdminLayout />}>
            <Route index element={<Navigate to="canteens" replace />} />
            <Route path="canteens" element={<CanteensPage />} />
            <Route path="branding" element={<BrandingPage />} />
            <Route path="strikes" element={<StrikesPage />} />
            <Route path="audit" element={<AuditPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </UniAdminThemeProvider>
    </ProtectedRoute>
  );
}
