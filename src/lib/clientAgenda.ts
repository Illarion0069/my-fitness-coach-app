/**
 * Pure helpers for the client's daily agenda: which booking comes next, and what
 * state the client's package is in. Dates and times are Limassol wall-clock
 * strings (YYYY-MM-DD / HH:MM); nothing here reads the device time zone.
 */

export interface AgendaRow {
  id: string;
  session_date: string;
  session_time: string | null;
  is_recurring: boolean;
  recurrence_day: number | null;
  recurrence_time: string | null;
  is_deducted?: boolean | null;
  recurrence_end_date?: string | null;
  recurring_exceptions?: string[] | null;
  duration_minutes?: number | null;
  created_at?: string | null;
}

export interface CyprusNow {
  /** YYYY-MM-DD on the Limassol calendar */
  date: string;
  /** HH:MM on the Limassol clock */
  time: string;
}

export interface AgendaItem<T extends AgendaRow = AgendaRow> {
  row: T;
  /** The real date of the next occurrence; null when a weekly entry has no usable weekday. */
  date: string | null;
  time: string | null;
  recurring: boolean;
  /** Started, but not finished yet. */
  inProgress: boolean;
}

const DEFAULT_DURATION_MIN = 60;
/** A little over a year: enough to step over long runs of skipped weeks. */
const HORIZON_DAYS = 371;

export const cyprusNow = (at: Date = new Date()): CyprusNow => {
  const date = at.toLocaleDateString('en-CA', { timeZone: 'Asia/Nicosia' });
  const time = at.toLocaleTimeString('en-GB', { timeZone: 'Asia/Nicosia', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return { date, time: time.slice(0, 5) };
};

const utc = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

export const addDays = (date: string, days: number): string =>
  new Date(utc(date) + days * 86400000).toISOString().slice(0, 10);

/** Whole calendar days from `from` to `to` (negative when `to` is earlier). */
export const daysBetween = (from: string, to: string): number => Math.round((utc(to) - utc(from)) / 86400000);

const weekdayOf = (date: string): number => new Date(utc(date)).getUTCDay();

const minutes = (time: string | null | undefined): number | null => {
  if (!time) return null;
  const [h, m] = time.slice(0, 5).split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};

/** 'upcoming' | 'now' | 'over' for a booking on today's date. A booking without a time lasts all day. */
const phaseToday = (time: string | null, duration: number | null | undefined, nowTime: string) => {
  const start = minutes(time);
  const now = minutes(nowTime) ?? 0;
  if (start == null) return 'upcoming' as const;
  if (now < start) return 'upcoming' as const;
  return now < start + (duration && duration > 0 ? duration : DEFAULT_DURATION_MIN) ? ('now' as const) : ('over' as const);
};

/**
 * The next real date of a weekly booking, honouring its first date, its end
 * date and every skipped date. Returns null when no occurrence is left.
 */
export function nextRecurringDate(row: AgendaRow, now: CyprusNow): string | null {
  if (row.recurrence_day == null) return null;
  const startedOn = row.session_date || String(row.created_at || '').slice(0, 10);
  const skipped = new Set((row.recurring_exceptions || []).map(String));
  for (let i = 0; i < HORIZON_DAYS; i++) {
    const date = addDays(now.date, i);
    if (row.recurrence_end_date && date > row.recurrence_end_date) return null;
    if (weekdayOf(date) !== row.recurrence_day) continue;
    if (startedOn && date < startedOn) continue;
    if (skipped.has(date)) continue;
    if (i === 0 && phaseToday(row.recurrence_time, row.duration_minutes, now.time) === 'over') continue;
    return date;
  }
  return null;
}

/**
 * Upcoming bookings in the order they happen. Weekly bookings are placed on
 * their next real date; a weekly booking with no occurrence left is dropped, and
 * one without a weekday is kept at the end with no date rather than a guess.
 */
export function buildAgenda<T extends AgendaRow>(rows: T[], now: CyprusNow): AgendaItem<T>[] {
  const items: AgendaItem<T>[] = [];
  for (const row of rows || []) {
    if (row.is_recurring) {
      const time = row.recurrence_time ? row.recurrence_time.slice(0, 5) : null;
      if (row.recurrence_day == null) {
        items.push({ row, date: null, time, recurring: true, inProgress: false });
        continue;
      }
      const date = nextRecurringDate(row, now);
      if (!date) continue;
      const inProgress = date === now.date && phaseToday(time, row.duration_minutes, now.time) === 'now';
      items.push({ row, date, time, recurring: true, inProgress });
      continue;
    }
    if (!row.session_date || row.session_date < now.date) continue;
    // A one-off booking is counted on the morning of its own day, so it stays on
    // the agenda for that day; any other counted row is already history.
    if (row.is_deducted && row.session_date !== now.date) continue;
    const time = row.session_time ? row.session_time.slice(0, 5) : null;
    const phase = row.session_date === now.date ? phaseToday(time, row.duration_minutes, now.time) : 'upcoming';
    if (phase === 'over') continue;
    items.push({ row, date: row.session_date, time, recurring: false, inProgress: phase === 'now' });
  }
  return items.sort((a, b) => {
    if (a.date !== b.date) return (a.date ?? '9999-12-31').localeCompare(b.date ?? '9999-12-31');
    return (a.time ?? '').localeCompare(b.time ?? '');
  });
}

export interface PackageLike {
  total_sessions: number;
  used_sessions: number;
  is_active: boolean;
  expires_at: string | null;
}

export type PackageStatus = 'none' | 'active' | 'exhausted' | 'expired' | 'inactive';

/** Days until the package's expiry (0 or less once it has passed); null when it has no expiry. */
export const packageDaysLeft = (pkg: PackageLike | null, nowMs: number = Date.now()): number | null => {
  if (!pkg?.expires_at) return null;
  const at = new Date(pkg.expires_at).getTime();
  return Number.isNaN(at) ? null : Math.ceil((at - nowMs) / 86400000);
};

export function packageStatus(pkg: PackageLike | null, nowMs: number = Date.now()): PackageStatus {
  if (!pkg) return 'none';
  if (pkg.total_sessions - pkg.used_sessions <= 0) return 'exhausted';
  const left = packageDaysLeft(pkg, nowMs);
  if (left != null && left <= 0) return 'expired';
  return pkg.is_active ? 'active' : 'inactive';
}

/** Russian plural form: pluralRu(21, ['день', 'дня', 'дней']) → 'день'. */
export const pluralRu = (n: number, forms: [string, string, string]): string => {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b === 1) return forms[0];
  if (b >= 2 && b <= 4) return forms[1];
  return forms[2];
};
