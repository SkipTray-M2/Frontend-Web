import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listCanteens } from '../../../api/canteensApi';
import { Button } from '../../../components/ui';
import type { CanteenDto } from '../../../types/canteens';
import { PaymentsLedgerSection } from '../components/PaymentsLedgerSection';

export function PaymentsLedgerPage() {
  const [canteens, setCanteens] = useState<CanteenDto[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listCanteens(controller.signal)
      .then(setCanteens)
      .catch(() => {
        // Non-blocking: ledger still renders without canteen dropdown options.
      });
    return () => controller.abort();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Payments &amp; Settlement Ledger
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View and monitor university payment transactions and settlement records.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setRefreshKey((k) => k + 1)}
          icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Refresh
        </Button>
      </div>

      <PaymentsLedgerSection canteens={canteens} refreshKey={refreshKey} />
    </div>
  );
}
