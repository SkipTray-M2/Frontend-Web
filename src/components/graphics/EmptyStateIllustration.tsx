export type EmptyStateVariant = 'tenants' | 'admins' | 'audit' | 'search' | 'generic';

interface EmptyStateIllustrationProps {
  variant?: EmptyStateVariant;
}

export function EmptyStateIllustration({ variant = 'generic' }: EmptyStateIllustrationProps) {
  const accent = variant === 'audit' ? '#4F46E5' : '#6366F1';
  return (
    <svg
      width="88"
      height="72"
      viewBox="0 0 88 72"
      fill="none"
      aria-hidden="true"
      className="mx-auto"
    >
      <rect x="10" y="14" width="68" height="46" rx="10" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.5" />
      <rect x="20" y="24" width="28" height="6" rx="3" fill={accent} fillOpacity="0.2" />
      <rect x="20" y="36" width="48" height="5" rx="2.5" fill="#E2E8F0" />
      <rect x="20" y="45" width="36" height="5" rx="2.5" fill="#E2E8F0" />
      <circle cx="64" cy="24" r="6" fill="#EEF2FF" stroke={accent} strokeWidth="1.5" />
    </svg>
  );
}
