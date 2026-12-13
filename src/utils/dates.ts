export function toLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + days);
  return toLocalDateString(dt);
}

export function diffDaysFromToday(dateStr: string, todayStr: string = toLocalDateString()): number {
  const target = parseLocalDate(dateStr).getTime();
  const today = parseLocalDate(todayStr).getTime();
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return '—';
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '—';
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(isoStr: string): string {
  if (!isoStr) return '—';
  const dt = new Date(isoStr);
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function getRelativeDueLabel(dateStr: string, todayStr: string = toLocalDateString()): string {
  const diff = diffDaysFromToday(dateStr, todayStr);
  if (diff < -1) return `${Math.abs(diff)} days overdue`;
  if (diff === -1) return '1 day overdue';
  if (diff === 0) return 'Due today';
  if (diff === 1) return 'Tomorrow';
  return `In ${diff} days`;
}

export function getReminderStatus(dateStr: string, completed = false, todayStr: string = toLocalDateString()) {
  if (completed) return 'Completed' as const;
  const diff = diffDaysFromToday(dateStr, todayStr);
  if (diff < 0) return 'Overdue' as const;
  if (diff === 0) return 'Due Today' as const;
  return 'Upcoming' as const;
}
