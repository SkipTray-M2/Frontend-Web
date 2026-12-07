import { CheckCircle2, Download, FileSpreadsheet, Upload, XCircle } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  bulkUploadCampusUsers,
  downloadUsersCsvTemplate,
  triggerCsvTextDownload,
} from '../../../api/uniAdminUsersApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import type { BulkCsvUploadResponse } from '../../../types/accounts';

interface BulkUploadUsersModalProps {
  open: boolean;
  onClose: () => void;
  onUploaded: () => void;
}

export function BulkUploadUsersModal({ open, onClose, onUploaded }: BulkUploadUsersModalProps) {
  const { pushToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BulkCsvUploadResponse | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedFile(null);
    setSubmitting(false);
    setDownloadingTemplate(false);
    setError(null);
    setResult(null);
  }, [open]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setError(null);
    setResult(null);
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    setError(null);
    try {
      const csvText = await downloadUsersCsvTemplate();
      triggerCsvTextDownload('users_onboarding_template.csv', csvText);
      pushToast('Downloaded CSV onboarding template.', 'success');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to download CSV template.'));
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!selectedFile) {
      setError('Select a .csv file to upload.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await bulkUploadCampusUsers(selectedFile);
      setResult(res);
      if (res.created_count > 0) {
        onUploaded();
      }
      if (res.failed_count === 0) {
        pushToast(`Successfully onboarded ${res.created_count} user(s).`, 'success');
      } else {
        pushToast(
          `Processed CSV: ${res.created_count} created, ${res.failed_count} failed.`,
          'info',
        );
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to upload CSV file.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      disableClose={submitting}
      maxWidthClass="max-w-2xl"
      title="Bulk Upload Campus Users (CSV)"
      description="Upload a CSV with columns: email, full_name, role, canteen_id."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            {result ? 'Close' : 'Cancel'}
          </Button>
          <Button
            type="submit"
            form="bulk-upload-users-form"
            variant="primary"
            loading={submitting}
            disabled={!selectedFile}
            icon={<Upload className="h-4 w-4" aria-hidden="true" />}
          >
            Upload CSV
          </Button>
        </>
      }
    >
      <form id="bulk-upload-users-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner title="CSV Upload Failed" message={error} />}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
          <span>
            Required columns:{' '}
            <code className="font-mono text-slate-800">email,full_name,role,canteen_id</code>
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            loading={downloadingTemplate}
            onClick={() => void handleDownloadTemplate()}
            icon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Download Template
          </Button>
        </div>

        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center">
          <FileSpreadsheet className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-slate-900">
            {selectedFile ? selectedFile.name : 'Choose a CSV file to import'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {selectedFile
              ? `${(selectedFile.size / 1024).toFixed(1)} KB · Ready to upload`
              : 'Allowed roles: STUDENT, TEACHER, GUEST, STAFF, CANTEEN_ADMIN'}
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="sr-only"
          />
          <div className="mt-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={submitting}
            >
              {selectedFile ? 'Choose Another File' : 'Select CSV File'}
            </Button>
          </div>
        </div>

        {result && (
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-700">
                    Created
                  </p>
                  <p className="font-mono text-lg font-bold tabular-nums text-emerald-900">
                    {result.created_count}
                  </p>
                </div>
              </div>

              <div
                className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 ${
                  result.failed_count > 0
                    ? 'border-rose-200 bg-rose-50'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <XCircle
                  className={`h-4 w-4 shrink-0 ${
                    result.failed_count > 0 ? 'text-rose-600' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <div>
                  <p
                    className={`text-[11px] font-medium uppercase tracking-wider ${
                      result.failed_count > 0 ? 'text-rose-700' : 'text-slate-500'
                    }`}
                  >
                    Failed
                  </p>
                  <p
                    className={`font-mono text-lg font-bold tabular-nums ${
                      result.failed_count > 0 ? 'text-rose-900' : 'text-slate-900'
                    }`}
                  >
                    {result.failed_count}
                  </p>
                </div>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="overflow-hidden rounded-lg border border-rose-200">
                <div className="border-b border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-900">
                  Rejected Rows ({result.errors.length})
                </div>
                <div className="max-h-56 overflow-y-auto bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2 font-medium">Row</th>
                        <th className="px-3 py-2 font-medium">Email</th>
                        <th className="px-3 py-2 font-medium">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {result.errors.map((errItem, idx) => (
                        <tr key={`${errItem.row}-${errItem.email}-${idx}`}>
                          <td className="px-3 py-2 font-mono font-medium tabular-nums text-slate-700">
                            {errItem.row}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-700">{errItem.email}</td>
                          <td className="px-3 py-2 text-rose-700">{errItem.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}
