interface SkipTrayLogoProps {
  compact?: boolean;
  subtitle?: string;
}

export function SkipTrayLogo({
  compact = false,
  subtitle = 'Platform Control',
}: SkipTrayLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill="#4F46E5" />
        <rect x="8.5" y="9.5" width="15" height="5" rx="1.5" fill="#FFFFFF" />
        <rect x="8.5" y="17.5" width="10" height="5" rx="1.5" fill="#C7D2FE" />
      </svg>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-sm font-semibold tracking-tight text-slate-900">SkipTray</span>
          <span className="mt-0.5 text-[11px] font-medium text-indigo-600">{subtitle}</span>
        </div>
      )}
    </div>
  );
}
