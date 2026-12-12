import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

interface CopyableFieldProps {
  label?: string;
  value: string;
  monospace?: boolean;
  compact?: boolean;
  copyLabel?: string;
  onCopied?: () => void;
  onCopyError?: (message: string) => void;
}

export function CopyableField({
  label,
  value,
  monospace = true,
  compact = false,
  copyLabel = 'Copy',
  onCopied,
  onCopyError,
}: CopyableFieldProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const handleCopy = async () => {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopied?.();
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const msg = 'Unable to copy to clipboard. Please copy the value manually.';
      setCopied(false);
      setCopyError(msg);
      onCopyError?.(msg);
    }
  };

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className={monospace ? 'font-mono text-xs text-slate-700' : 'text-xs text-slate-700'}>
          {value}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${value}`}
          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </span>
    );
  }

  return (
    <div>
      {label && <p className="mb-1 text-xs font-medium text-slate-600">{label}</p>}
      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
        <span
          className={`truncate text-sm text-slate-900 ${monospace ? 'font-mono' : ''}`}
        >
          {value}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {copyLabel}
            </>
          )}
        </button>
      </div>
      {copyError && <p className="mt-1 text-xs text-rose-600">{copyError}</p>}
    </div>
  );
}
