import { eachWeekOfInterval, format } from 'date-fns';

export interface FinancePackageRecord {
  id: string;
  user_id: string;
  total_sessions: number;
  used_sessions: number;
  is_active: boolean;
  purchased_at: string;
  package_name: string;
  price_paid: number | null;
  package_type?: string | null;
  activated_at?: string | null;
}

/** Unlimited membership: one fixed price for a period, never a price per session. */
export const UNLIMITED_MEMBERSHIP_PRICE = 1490;
const isUnlimitedPackage = (pkg: FinancePackageRecord) => pkg.package_type === 'unlimited';

export interface FinanceLedgerEntry {
  id: string;
  user_id: string;
  delta: number;
  reason: string;
  created_at: string;
  package_id: string;
}

export interface FinanceSessionRecord {
  id: string;
  user_id: string;
  session_date: string;
  is_recurring: boolean;
  is_deducted: boolean;
  notes: string | null;
}

export interface FinanceProfileRecord {
  user_id: string;
  full_name: string;
  archived_at: string | null;
}

interface MonthRange {
  monthStart: Date;
  monthEnd: Date;
}

interface PersonalRevenueInput extends MonthRange {
  packages: FinancePackageRecord[];
  noPackageSessionCounts: Record<string, number>;
  profiles: FinanceProfileRecord[];
}

const PRICE_MAP: Record<number, number> = {
  1: 100,
  8: 750,
  10: 1000,
  12: 1030,
  20: 1599,
};

// Clients who always pay €100 per session (no package)
const PAY_PER_SESSION_NAMES = ['boris', 'nitay', 'eugeny'];
// Clients who train for free
const FREE_CLIENT_NAMES = ['rom', 'natali', 'alexander'];

export function isPayPerSession(name: string): boolean {
  const lower = name.toLowerCase();
  return PAY_PER_SESSION_NAMES.some(n => lower.includes(n));
}

export function isFreeClient(name: string): boolean {
  const lower = name.toLowerCase();
  return FREE_CLIENT_NAMES.some(n => lower.includes(n));
}

export function getPackagePrice(pkg: FinancePackageRecord): number {
  if (pkg.price_paid != null) return pkg.price_paid;
  if (isUnlimitedPackage(pkg)) return UNLIMITED_MEMBERSHIP_PRICE;
  return PRICE_MAP[pkg.total_sessions] || pkg.total_sessions * 85;
}

export function getPerSessionPrice(pkg: FinancePackageRecord): number {
  // A membership has no session count: its income is recognised once, on activation.
  if (isUnlimitedPackage(pkg) || pkg.total_sessions <= 0) return 0;
  const price = getPackagePrice(pkg);
  return Math.round(price / pkg.total_sessions);
}

function getNoPackageRevenue(
  noPackageSessionCounts: Record<string, number>,
  profiles: FinanceProfileRecord[],
): number {
  return Object.entries(noPackageSessionCounts).reduce((total, [userId, count]) => {
    const name = profiles.find(p => p.user_id === userId)?.full_name || '';
    return isFreeClient(name) ? total : total + count * 100;
  }, 0);
}

/** Personal-training sales only. Reload/group revenue is reported separately. */
export function calculateMonthlyPersonalRevenue({
  packages,
  noPackageSessionCounts,
  profiles,
  monthStart,
  monthEnd,
}: PersonalRevenueInput): number {
  const packageRevenue = packages
    .filter(p => {
      const d = new Date(p.purchased_at);
      return d >= monthStart && d <= monthEnd;
    })
    .reduce((sum, p) => sum + getPackagePrice(p), 0);

  return packageRevenue + getNoPackageRevenue(noPackageSessionCounts, profiles);
}

/** Personal-training income delivered in the selected month, without group classes. */
export function calculateEarnedPersonalRevenue({
  ledger,
  packages,
  noPackageSessionCounts,
  profiles,
  monthStart,
  monthEnd,
}: PersonalRevenueInput & { ledger: FinanceLedgerEntry[] }): number {
  const packageRevenue = ledger
    .filter(e => {
      const d = new Date(e.created_at);
      return d >= monthStart && d <= monthEnd && e.delta > 0;
    })
    .reduce((total, entry) => {
      const pkg = packages.find(p => p.id === entry.package_id);
      return pkg ? total + getPerSessionPrice(pkg) : total;
    }, 0);

  // Unlimited memberships: the whole price in the month the trainer activated them.
  const membershipRevenue = packages
    .filter(p => {
      if (!isUnlimitedPackage(p) || !p.activated_at) return false;
      const d = new Date(p.activated_at);
      return d >= monthStart && d <= monthEnd;
    })
    .reduce((sum, p) => sum + getPackagePrice(p), 0);

  return packageRevenue + membershipRevenue + getNoPackageRevenue(noPackageSessionCounts, profiles);
}

/** Expected personal-training income for the selected month, without group classes. */
export function calculateExpectedPersonalRevenue({
  packages,
  sessions,
  noPackageSessionCounts,
  profiles,
  monthStart,
  monthEnd,
}: PersonalRevenueInput & { sessions: FinanceSessionRecord[] }): number {
  const weeksInMonth = eachWeekOfInterval({ start: monthStart, end: monthEnd }, { weekStartsOn: 1 }).length;
  let total = 0;

  const activeClients = new Set(packages.filter(p => p.is_active).map(p => p.user_id));
  activeClients.forEach(userId => {
    const recurring = sessions.filter(s => s.user_id === userId && s.is_recurring);
    const oneOff = sessions.filter(s => {
      if (s.is_recurring) return false;
      const d = new Date(s.session_date + 'T00:00:00');
      return s.user_id === userId && d >= monthStart && d <= monthEnd;
    });
    const sessionCount = recurring.length * weeksInMonth + oneOff.length;
    const userPkg = packages.find(p => p.user_id === userId && p.is_active && !isUnlimitedPackage(p));
    if (userPkg) total += sessionCount * getPerSessionPrice(userPkg);
  });

  return Math.round(total + getNoPackageRevenue(noPackageSessionCounts, profiles));
}

export interface FinanceExpenseRecord {
  id: string;
  trainer_user_id: string;
  title: string;
  amount: number;
  expense_date: string;
  created_at: string;
  updated_at: string;
}

/** Expenses use their stored Limassol calendar date, with no device-timezone conversion. */
export function sumMonthlyExpenses(
  expenses: FinanceExpenseRecord[],
  monthStart: Date,
  monthEnd: Date,
): number {
  const startKey = format(monthStart, 'yyyy-MM-dd');
  const endKey = format(monthEnd, 'yyyy-MM-dd');
  const total = expenses
    .filter(expense => expense.expense_date >= startKey && expense.expense_date <= endKey)
    .reduce((sum, expense) => sum + Number(expense.amount), 0);
  return Math.round(total * 100) / 100;
}

/** Monthly profit is personal income minus expenses; a negative result is kept visible. */
export function calculateMonthlyProfit(personalIncome: number, expensesTotal: number): number {
  return Math.round((personalIncome - expensesTotal) * 100) / 100;
}

/** The forecast is shown only while viewing the next Cyprus calendar month. */
export function shouldShowExpectedRevenue(selectedMonth: Date, now: Date): boolean {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Nicosia',
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(now);
  const year = Number(parts.find(p => p.type === 'year')?.value);
  const month = Number(parts.find(p => p.type === 'month')?.value);
  const nextMonthIndex = year * 12 + month + 1; // Cyprus month is 1-based; advance it by one
  const selectedMonthIndex = selectedMonth.getFullYear() * 12 + selectedMonth.getMonth() + 1;
  return selectedMonthIndex === nextMonthIndex;
}
