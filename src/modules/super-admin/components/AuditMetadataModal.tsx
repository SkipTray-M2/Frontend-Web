import { Button, Modal } from '../../../components/ui';

interface AuditMetadataModalProps {
  open: boolean;
  title: string;
  metadata: Record<string, unknown>;
  onClose: () => void;
}

export function AuditMetadataModal({
  open,
  title,
  metadata,
  onClose,
}: AuditMetadataModalProps) {
  const entries = Object.entries(metadata);

  return (
    <Modal
      open={open}
      title={title}
      description="Structured JSONB audit metadata"
      onClose={onClose}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {entries.length === 0 ? (
        <p className="text-sm text-slate-500">No additional metadata recorded for this event.</p>
      ) : (
        <dl className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50">
          {entries.map(([key, value]) => (
            <div key={key} className="grid grid-cols-3 gap-3 px-3.5 py-2.5 text-xs">
              <dt className="font-mono font-medium text-slate-600">{key}</dt>
              <dd className="col-span-2 break-all font-mono text-slate-900">
                {typeof value === 'object' && value !== null
                  ? JSON.stringify(value)
                  : String(value)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Modal>
  );
}
