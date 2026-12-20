/**
 * Unlimited Personal Training — one policy for the browser and the Edge functions.
 *
 * A membership is a period entitlement, not a balance: it is valid for 30 Cyprus
 * calendar days starting on the day the trainer activates it, and it authorises a
 * session only when the session's own date falls inside that period. Nothing ever
 * shortens, extends, freezes or debits it.
 */
export const CYPRUS_TZ = 'Asia/Nicosia';
export const UNLIMITED_TYPE = 'unlimited';
export const UNLIMITED_DAYS = 30;
export const UNLIMITED_PRICE = 1490;
export const UNLIMITED_NAME = 'Unlimited Personal Training';
/** Ledger reason of a session held under the membership: an audit row with delta 0. */
export const UNLIMITED_LEDGER_REASON = 'unlimited_session';

export interface MembershipLike {
  package_type?: string | null;
  activated_at?: string | null;
  is_active?: boolean | null;
}

export type UnlimitedState = 'pending' | 'active' | 'expired' | 'cancelled';

export const isUnlimited = (pkg: MembershipLike | null | undefined): boolean =>
  pkg?.package_type === UNLIMITED_TYPE;

/** Cyprus calendar date (YYYY-MM-DD) of an instant. */
export const cyprusDate = (at: Date | string | number = new Date()): string =>
  new Date(at).toLocaleDateString('en-CA', { timeZone: CYPRUS_TZ });

export const addDays = (date: string, days: number): string => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const dayDiff = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

/** First and last valid Cyprus dates (both inclusive); null until the trainer activates. */
export function unlimitedPeriod(pkg: MembershipLike | null | undefined): { firstDay: string; lastDay: string } | null {
  if (!isUnlimited(pkg) || !pkg?.activated_at) return null;
  const at = new Date(pkg.activated_at);
  if (Number.isNaN(at.getTime())) return null;
  const firstDay = cyprusDate(at);
  return { firstDay, lastDay: addDays(firstDay, UNLIMITED_DAYS - 1) };
}

export function unlimitedState(pkg: MembershipLike, today: string = cyprusDate()): UnlimitedState {
  const period = unlimitedPeriod(pkg);
  if (!period) return pkg.is_active === false ? 'cancelled' : 'pending';
  if (today > period.lastDay) return 'expired';
  return pkg.is_active === false ? 'cancelled' : 'active';
}

/** Membership days still available, today included: 30 on the activation day, 1 on the last, then 0. */
export function unlimitedDaysLeft(pkg: MembershipLike, today: string = cyprusDate()): number {
  const period = unlimitedPeriod(pkg);
  if (!period || today > period.lastDay) return 0;
  return Math.min(UNLIMITED_DAYS, dayDiff(today < period.firstDay ? period.firstDay : today, period.lastDay) + 1);
}

/** The entitlement test, by the session's own Cyprus date — never by the booking date. */
export function unlimitedCoversDate(pkg: MembershipLike | null | undefined, sessionDate: string): boolean {
  const period = unlimitedPeriod(pkg);
  if (!period || pkg?.is_active === false) return false;
  return sessionDate >= period.firstDay && sessionDate <= period.lastDay;
}

export const findUnlimitedFor = <T extends MembershipLike>(packages: T[] | null | undefined, sessionDate: string): T | null =>
  (packages || []).find(p => unlimitedCoversDate(p, sessionDate)) ?? null;

/** The membership worth showing: active first, then one awaiting activation, then the latest ended one. */
export function pickDisplayMembership<T extends MembershipLike & { created_at?: string | null }>(
  packages: T[] | null | undefined,
  today: string = cyprusDate(),
): T | null {
  const list = (packages || []).filter(isUnlimited)
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  const by = (s: UnlimitedState) => list.find(p => unlimitedState(p, today) === s);
  return by('active') ?? by('pending') ?? by('expired') ?? null;
}
