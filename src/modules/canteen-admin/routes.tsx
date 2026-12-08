import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../../core/auth';
import { AppShell } from '../../core/layout/AppShell';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { InventoryPage } from './pages/InventoryPage';
import { MenuPage } from './pages/MenuPage';
import { OverviewPage } from './pages/OverviewPage';
import { ReviewsNoShowsPage } from './pages/ReviewsNoShowsPage';
import { SettingsPage } from './pages/SettingsPage';
import { StaffPage } from './pages/StaffPage';

export function CanteenAdminRoutes() {
  return (
    <ProtectedRoute allowedRoles={['CANTEEN_ADMIN']}>
      <Routes>
        <Route element={<AppShell maxWidthClass="max-w-7xl" />}>
          <Route index element={<OverviewPage />} />
          <Route path="menu" element={<MenuPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="staff" element={<StaffPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="reviews" element={<ReviewsNoShowsPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </ProtectedRoute>
  );
}
