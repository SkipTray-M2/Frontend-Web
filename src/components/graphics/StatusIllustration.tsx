export type StatusIllustrationVariant =
  | 'forbidden-403'
  | 'not-found-404'
  | 'error-boundary'
  | 'phone-denied';

interface StatusIllustrationProps {
  variant: StatusIllustrationVariant;
}

export function StatusIllustration({ variant }: StatusIllustrationProps) {
  const isDanger = variant === 'forbidden-403' || variant === 'error-boundary' || variant === 'phone-denied';
  const stroke = isDanger ? '#BE123C' : '#4F46E5';
  const fill = isDanger ? '#FFF1F2' : '#EEF2FF';

  return (
    <svg
      width="72"
      height="72"
      viewBox="0 0 72 72"
      fill="none"
      aria-hidden="true"
      className="mx-auto"
    >
      <rect x="6" y="6" width="60" height="60" rx="16" fill={fill} stroke={stroke} strokeOpacity="0.25" strokeWidth="1.5" />
      {variant === 'forbidden-403' && (
        <path
          d="M36 20L49 25.5V35C49 43.2 43.4 50.4 36 52.5C28.6 50.4 23 43.2 23 35V25.5L36 20Z"
          stroke={stroke}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
      {variant === 'not-found-404' && (
        <>
          <circle cx="33" cy="33" r="10" stroke={stroke} strokeWidth="2" />
          <path d="M40.5 40.5L49 49" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {variant === 'error-boundary' && (
        <>
          <path d="M36 22L50 47H22L36 22Z" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M36 32V38" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <circle cx="36" cy="42.5" r="1.25" fill={stroke} />
        </>
      )}
      {variant === 'phone-denied' && (
        <>
          <rect x="26" y="18" width="20" height="36" rx="3" stroke={stroke} strokeWidth="2" />
          <path d="M22 50L50 22" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
