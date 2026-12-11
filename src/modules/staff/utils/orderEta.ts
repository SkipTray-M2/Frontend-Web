/**
 * Pure formatters for backend-provided order ETA fields (estimated_prep_minutes, estimated_ready_at).
 * Never applies client-side per-item increments or time adjustments.
 */

export function formatEstimatedPrepMinutes(
  minutes?: number | null,
  compact = false,
): string | null {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 0) {
    return null;
  }
  if (compact) {
    return `${minutes} min`;
  }
  return `${minutes} minute${minutes === 1 ? '' : 's'}`;
}

export function formatEstimatedReadyAt(iso?: string | null): string | null {
  if (typeof iso !== 'string') return null;
  const trimmed = iso.trim();
  if (!trimmed) return null;

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed;
  }

  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed);
}
