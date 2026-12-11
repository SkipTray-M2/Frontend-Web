import { useState } from 'react';
import { formatTenantDomain } from '../../core/utils/formatters';
import { isSafeHttpUrl, isValidHexColor } from '../../core/utils/validators';

interface ColorSwatchPreviewProps {
  displayName: string;
  slug?: string;
  primaryColor: string;
  logoUrl?: string | null;
}

export function ColorSwatchPreview({
  displayName,
  slug,
  primaryColor,
  logoUrl,
}: ColorSwatchPreviewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const safeColor = isValidHexColor(primaryColor) ? primaryColor : '#4F46E5';
  const showImage = isSafeHttpUrl(logoUrl) && !imgFailed;
  const initials = (displayName || slug || 'ST').trim().slice(0, 2).toUpperCase();

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
        <span>White-Label Header Preview</span>
        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-slate-700">
          <span
            className="inline-block h-3 w-3 rounded-full border border-slate-300"
            style={{ backgroundColor: safeColor }}
          />
          {safeColor.toUpperCase()}
        </span>
      </div>
      <div
        className="flex items-center gap-3 rounded-md px-3.5 py-2.5 text-white"
        style={{ backgroundColor: safeColor }}
      >
        {showImage ? (
          <img
            src={logoUrl!}
            alt={`${displayName || slug || 'University'} logo`}
            onError={() => setImgFailed(true)}
            className="h-8 w-8 rounded bg-white object-contain p-0.5"
          />
        ) : (
          <div className="flex h-8 w-8 items-center justify-center rounded bg-white/20 text-xs font-semibold text-white">
            {initials}
          </div>
        )}
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{displayName || 'University Name'}</div>
          <div className="truncate font-mono text-[11px] text-white/85">
            {slug ? formatTenantDomain(slug) : 'Campus Portal Preview'}
          </div>
        </div>
      </div>
    </div>
  );
}
