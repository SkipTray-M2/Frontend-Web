import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ProtectedRoute, useAuth } from '../../core/auth';
import { AppShell } from '../../core/layout/AppShell';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { QueueDelayHeaderBar } from './components/QueueDelayHeaderBar';
import { StaffQueueProvider } from './hooks/useKitchenRealtime';
import { KitchenAndHandoverPage } from './pages/KitchenAndHandoverPage';
import { QuickMenuPage } from './pages/QuickMenuPage';
import { StaffAccountsPage } from './pages/StaffAccountsPage';

function HandoverRedirect() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  params.set('tab', 'handover');
  return <Navigate to={`/staff/kitchen?${params.toString()}`} replace />;
}

function StaffIndexRedirect() {
  const { profile } = useAuth();
  if (profile?.role === 'CANTEEN_ADMIN') {
    return <Navigate to="menu" replace />;
  }
  return <Navigate to="kitchen" replace />;
}

function StaffOnlyKitchenRoute() {
  const { profile } = useAuth();
  if (profile?.role === 'CANTEEN_ADMIN') {
    return <Navigate to="/staff/menu" replace />;
  }
  return (
    <ProtectedRoute allowedRoles={['STAFF', 'KITCHEN_STAFF']}>
      <KitchenAndHandoverPage />
    </ProtectedRoute>
  );
}

function StaffShell() {
  const { profile } = useAuth();
  if (profile?.role === 'CANTEEN_ADMIN') {
    return <AppShell maxWidthClass="max-w-[90rem]" />;
  }
  return (
    <StaffQueueProvider>
      <AppShell headerSlot={<QueueDelayHeaderBar />} maxWidthClass="max-w-[90rem]" />
    </StaffQueueProvider>
  );
}

export function StaffRoutes() {
  return (
    <ProtectedRoute allowedRoles={['STAFF', 'KITCHEN_STAFF', 'CANTEEN_ADMIN']}>
      <Routes>
        <Route element={<StaffShell />}>
          <Route index element={<StaffIndexRedirect />} />
          <Route path="kitchen" element={<StaffOnlyKitchenRoute />} />
          <Route
            path="handover"
            element={
              <ProtectedRoute allowedRoles={['STAFF', 'KITCHEN_STAFF']}>
                <HandoverRedirect />
              </ProtectedRoute>
            }
          />
          <Route path="menu" element={<QuickMenuPage />} />
          <Route
            path="team"
            element={
              <ProtectedRoute allowedRoles={['CANTEEN_ADMIN']}>
                <StaffAccountsPage />
              </ProtectedRoute>
            }
          />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </ProtectedRoute>
  );
}
