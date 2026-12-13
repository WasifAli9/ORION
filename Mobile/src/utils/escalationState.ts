import type { RecentCase } from '../types/metrics';

/** Cases waiting for a staff member to take them. */
export function needsAccept(item: RecentCase | null | undefined): boolean {
  return Boolean(
    item &&
      !item.owner_email &&
      ['pending', 'callback_scheduled'].includes(item.status || ''),
  );
}

/** Open cases already owned by someone and in live handoff. */
export function withStaff(item: RecentCase | null | undefined): boolean {
  return Boolean(
    item &&
      item.owner_email &&
      ['accepted', 'in_progress', 'callback_scheduled'].includes(item.status || ''),
  );
}

export function isClosed(item: RecentCase | null | undefined): boolean {
  return Boolean(
    item && ['resolved', 'cancelled', 'unreachable'].includes(item.status || ''),
  );
}

export function caseStage(
  item: RecentCase | null | undefined,
): 'needs_accept' | 'with_staff' | 'waiting' | 'closed' | 'unknown' {
  if (!item) return 'unknown';
  if (needsAccept(item)) return 'needs_accept';
  if (isClosed(item)) return 'closed';
  if (withStaff(item) || item.phase === 'operator') return 'with_staff';
  if (item.phase === 'waiting' || item.status === 'pending') return 'waiting';
  return 'unknown';
}

export function percent(part: number, whole: number): string {
  if (!whole) return '—';
  return `${Math.round((part / whole) * 100)}%`;
}

export function relativeTime(iso?: string): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return iso.slice(0, 16);
  const diff = Date.now() - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatDuration(seconds?: number): string {
  if (seconds == null || Number.isNaN(seconds)) return '—';
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m < 60) return `${m}:${String(r).padStart(2, '0')}`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}
