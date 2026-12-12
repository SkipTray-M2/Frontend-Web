export function formatAuditTimestamp(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatGuestExpiry(iso?: string | null, timeZone?: string): string {
  if (!iso) return 'N/A';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Invalid timestamp';
  try {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      ...(timeZone ? { timeZone, timeZoneName: 'short' } : {}),
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  }
}

function getTenantDomainSuffix(cleanSlug?: string): string {
  if (typeof window === 'undefined' || !window.location?.hostname) {
    return 'localhost';
  }
  const host = window.location.hostname.toLowerCase();
  const port = window.location.port ? `:${window.location.port}` : '';

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host)
  ) {
    return `localhost${port}`;
  }

  const parts = host.split('.');
  const first = parts[0] ?? '';
  const shouldStripPrefix =
    parts.length >= 3 &&
    (first === 'admin' ||
      first === 'www' ||
      first === 'api' ||
      Boolean(cleanSlug && first === cleanSlug));
  const baseHost = shouldStripPrefix ? parts.slice(1).join('.') : host;
  return `${baseHost}${port}`;
}

export function formatTenantDomain(slug?: string | null): string {
  const cleanSlug = slug?.trim().toLowerCase();
  if (!cleanSlug) return '—';
  return `${cleanSlug}.${getTenantDomainSuffix(cleanSlug)}`;
}

export function formatTenantUrl(slug?: string | null): string {
  const domain = formatTenantDomain(slug);
  if (domain === '—') return '—';
  const protocol =
    typeof window !== 'undefined' && window.location?.protocol === 'https:' ? 'https:' : 'http:';
  return `${protocol}//${domain}`;
}

export function generateTempPassword(length = 14): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*';
  const all = upper + lower + digits + symbols;

  const pick = (pool: string) => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return pool[(arr[0] ?? 0) % pool.length] ?? 'A';
  };

  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const j = (arr[0] ?? 0) % (i + 1);
    const tmp = chars[i]!;
    chars[i] = chars[j]!;
    chars[j] = tmp;
  }
  return chars.join('');
}
