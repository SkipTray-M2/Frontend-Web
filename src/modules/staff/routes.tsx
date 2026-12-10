import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../../core/auth';
import { AppShell } from '../../core/layout/AppShell';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { QueueDelayHeaderBar } from './components/QueueDelayHeaderBar';
import { StaffQueueProvider } from './hooks/useKitchenRealtime';
import { CounterHandoverPage } from './pages/CounterHandoverPage';
import { KitchenKanbanPage } from './pages/KitchenKanbanPage';
import { QuickMenuPage } from './pages/QuickMenuPage';

function StaffShell() {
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
          <Route index element={<Navigate to="kitchen" replace />} />
          <Route path="kitchen" element={<KitchenKanbanPage />} />
          <Route path="kanban" element={<Navigate to="/staff/kitchen" replace />} />
          <Route path="handover" element={<CounterHandoverPage />} />
          <Route path="menu" element={<QuickMenuPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </ProtectedRoute>
  );
}
