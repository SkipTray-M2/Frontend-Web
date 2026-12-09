import { ChefHat, QrCode } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { CounterHandoverPage } from './CounterHandoverPage';
import { KitchenKanbanPage } from './KitchenKanbanPage';

type StaffWorkspaceTab = 'kanban' | 'handover';

export function KitchenAndHandoverPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const hasOrderId = Boolean(searchParams.get('order_id'));
  const activeTab: StaffWorkspaceTab =
    searchParams.get('tab') === 'handover' || hasOrderId ? 'handover' : 'kanban';

  const switchTab = (next: StaffWorkspaceTab) => {
    if (next === 'kanban') {
      setSearchParams({});
      return;
    }
    const orderId = searchParams.get('order_id');
    setSearchParams(orderId ? { tab: 'handover', order_id: orderId } : { tab: 'handover' });
  };

  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
        <button
          type="button"
          onClick={() => switchTab('kanban')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
            activeTab === 'kanban'
              ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <ChefHat className="h-4 w-4" aria-hidden="true" />
          Live Kitchen Kanban
        </button>
        <button
          type="button"
          onClick={() => switchTab('handover')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
            activeTab === 'handover'
              ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <QrCode className="h-4 w-4" aria-hidden="true" />
          Counter Handover
        </button>
      </div>

      {activeTab === 'kanban' ? <KitchenKanbanPage /> : <CounterHandoverPage />}
    </div>
  );
}
