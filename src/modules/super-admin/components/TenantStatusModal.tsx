import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { toggleTenantStatus } from '../../../api/tenantsApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { formatTenantDomain } from '../../../core/utils/formatters';
import type { TenantDto } from '../../../types/tenants';

interface TenantStatusModalProps {
  tenant: TenantDto | null;
  onClose: () => void;
  onUpdated: (tenantId: string, nextActive: boolean) => void;
}

export function TenantStatusModal({ tenant, onClose, onUpdated }: TenantStatusModalProps) {
  const { pushToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!tenant) return null;

  const nextActive = !tenant.is_active;
  const isSuspending = !nextActive;

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await toggleTenantStatus(tenant.id, nextActive);
      pushToast(
        `${tenant.name} is now ${res.is_active ? 'Active' : 'Suspended'}.`,
        'success',
      );
      onUpdated(tenant.id, res.is_active);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update university status.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(tenant)}
      title={isSuspending ? 'Suspend University Tenant' : 'Activate University Tenant'}
      description={`${tenant.name} (${formatTenantDomain(tenant.slug)})`}
      onClose={onClose}
      disableClose={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant={isSuspending ? 'danger' : 'primary'}
            loading={submitting}
            onClick={() => void handleConfirm()}
          >
            {isSuspending ? 'Confirm Suspension' : 'Activate University'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {isSuspending ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium">Immediate Session Revocation</p>
                <p className="text-xs text-amber-800">
                  Suspending <strong>{tenant.name}</strong> immediately blocks all mobile app and
                  university web portal logins and revokes active Supabase sessions for this tenant.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-600">
            Reactivating <strong>{tenant.name}</strong> restores portal and mobile app access for
            authorized users in this university.
          </p>
        )}
        {error && <ErrorBanner message={error} />}
      </div>
    </Modal>
  );
}
