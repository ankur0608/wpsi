const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const APP_TIMEZONE = 'Asia/Kolkata';

export function getISTDateKey(date: Date = new Date()): string {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function parseDateKeyUTC(dateKey: string): number {
  return Date.parse(`${dateKey}T00:00:00.000Z`);
}

export function shiftISTDateKey(dateKey: string, deltaDays: number): string {
  return new Date(parseDateKeyUTC(dateKey) + deltaDays * DAY_MS).toISOString().slice(0, 10);
}

export function diffISTDays(fromDateKey: string, toDateKey: string): number {
  return Math.round((parseDateKeyUTC(toDateKey) - parseDateKeyUTC(fromDateKey)) / DAY_MS);
}

export function getISTDayBounds(dateKey: string): { start: Date; end: Date } {
  const startUtcMs = parseDateKeyUTC(dateKey) - IST_OFFSET_MS;
  return {
    start: new Date(startUtcMs),
    end: new Date(startUtcMs + DAY_MS - 1),
  };
}

export function getISTISOWeekKey(input: Date | string = new Date()): string {
  const dateKey = typeof input === 'string' ? input : getISTDateKey(input);
  const [y, m, day] = dateKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1, day));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / DAY_MS) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function formatISTDateTime(date: Date | string = new Date()): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleString('en-IN', {
    timeZone: APP_TIMEZONE,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatISTShortDate(dateKey: string): string {
  return new Date(parseDateKeyUTC(dateKey)).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function msUntilISTMidnight(now: Date = new Date()): number {
  const todayKey = getISTDateKey(now);
  const { end } = getISTDayBounds(todayKey);
  return Math.max(0, end.getTime() + 1 - now.getTime());
}
