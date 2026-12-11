import { PaymentsLedgerTab } from '../components/PaymentsLedgerTab';

export function PaymentsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Payments &amp; Intents Ledger
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Read-only tenant payment settlement audit, linked orders, and late-webhook refund flags.
        </p>
      </div>

      <PaymentsLedgerTab />
    </div>
  );
}
