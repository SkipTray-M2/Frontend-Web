import { isValidHexColor, isValidSlug } from '../utils/validators';

const RESERVED_SUBDOMAINS = new Set(['admin', 'www', 'api', 'app', 'portal', 'localhost']);

let cachedQueryTenantSlug: string | null = null;

function extractSubdomainSlug(hostname: string): string | null {
  const lower = hostname.trim().toLowerCase();
  if (!lower || lower === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(lower)) {
    return null;
  }

  const parts = lower.split('.').filter(Boolean);
  if (parts.length < 2) return null;

  // Support <slug>.skiptray.com (3+ parts) or <slug>.localhost (2 parts in local dev)
  const isLocalSubdomain = parts.length === 2 && parts[1] === 'localhost';
  const isDomainSubdomain = parts.length >= 3;
  if (!isLocalSubdomain && !isDomainSubdomain) {
    return null;
  }

  const candidate = parts[0] ?? '';
  if (RESERVED_SUBDOMAINS.has(candidate)) {
    return null;
  }
  return isValidSlug(candidate) ? candidate : null;
}

export function resolveTenantSlug(search?: string, hostname?: string): string | null {
  const effectiveSearch =
    search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const params = new URLSearchParams(effectiveSearch);
  const querySlug = params.get('tenant')?.trim().toLowerCase() ?? '';
  if (querySlug && isValidSlug(querySlug)) {
    cachedQueryTenantSlug = querySlug;
    return querySlug;
  }

  const effectiveHost =
    hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '');
  const subdomainSlug = extractSubdomainSlug(effectiveHost);
  if (subdomainSlug) {
    return subdomainSlug;
  }

  return cachedQueryTenantSlug;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function toHex([r, g, b]: [number, number, number]): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  weightB: number,
): [number, number, number] {
  const w = Math.max(0, Math.min(1, weightB));
  return [
    a[0] * (1 - w) + b[0] * w,
    a[1] * (1 - w) + b[1] * w,
    a[2] * (1 - w) + b[2] * w,
  ];
}

function getRelativeLuminance([r, g, b]: [number, number, number]): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export interface TenantThemeCssVars {
  '--tenant-primary': string;
  '--tenant-primary-hover': string;
  '--tenant-primary-soft': string;
  '--tenant-primary-border': string;
  '--tenant-primary-fg': string;
  '--tenant-primary-text': string;
}

export function computeTenantThemeVars(primaryColor?: string | null): TenantThemeCssVars {
  const safeHex =
    primaryColor && isValidHexColor(primaryColor) ? primaryColor.toUpperCase() : '#4F46E5';
  const baseRgb = parseHexRgb(safeHex);
  const hoverHex = toHex(mixRgb(baseRgb, [0, 0, 0], 0.16));
  const softHex = toHex(mixRgb(baseRgb, [255, 255, 255], 0.9));
  const borderHex = toHex(mixRgb(baseRgb, [255, 255, 255], 0.72));
  const textOnSoftHex = getRelativeLuminance(baseRgb) > 0.45 ? toHex(mixRgb(baseRgb, [0, 0, 0], 0.35)) : safeHex;
  const fgHex = getRelativeLuminance(baseRgb) > 0.55 ? '#0F172A' : '#FFFFFF';

  return {
    '--tenant-primary': safeHex,
    '--tenant-primary-hover': hoverHex,
    '--tenant-primary-soft': softHex,
    '--tenant-primary-border': borderHex,
    '--tenant-primary-fg': fgHex,
    '--tenant-primary-text': textOnSoftHex,
  };
}
