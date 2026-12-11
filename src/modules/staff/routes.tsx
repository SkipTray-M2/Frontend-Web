import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, useAuth } from '../../core/auth';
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
  const { isHydratingAuth } = useAuth();

  if (isHydratingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xs">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          <p className="mt-3 text-sm font-medium text-slate-700">Verifying operator session...</p>
        </div>
      </div>
    );
  }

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
