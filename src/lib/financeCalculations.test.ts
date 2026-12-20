import { describe, expect, it } from 'vitest';
import {
  calculateEarnedPersonalRevenue,
  calculateExpectedPersonalRevenue,
  calculateMonthlyPersonalRevenue,
  calculateMonthlyProfit,
  shouldShowExpectedRevenue,
  sumMonthlyExpenses,
  type FinanceLedgerEntry,
  type FinancePackageRecord,
  type FinanceProfileRecord,
  type FinanceSessionRecord,
} from './financeCalculations';

const monthStart = new Date(2026, 11, 1);
const monthEnd = new Date(2026, 11, 31, 23, 59, 59, 999);

const personalPackage: FinancePackageRecord = {
  id: 'pkg-1',
  user_id: 'client-1',
  total_sessions: 8,
  used_sessions: 1,
  is_active: true,
  purchased_at: '2026-12-10T10:00:00Z',
  package_name: '8 personal sessions',
  price_paid: 750,
};

const profiles: FinanceProfileRecord[] = [
  { user_id: 'client-1', full_name: 'Personal Client', archived_at: null },
  { user_id: 'client-2', full_name: 'Paying Client', archived_at: null },
  { user_id: 'client-3', full_name: 'Rom Free', archived_at: null },
];

const noPackageSessionCounts = { 'client-2': 2, 'client-3': 1 };

const sharedInput = {
  packages: [personalPackage],
  noPackageSessionCounts,
  profiles,
  monthStart,
  monthEnd,
};

describe('personal-only finance totals', () => {
  it('counts €750 of personal package sales plus €200 of personal single sessions, without Reload income', () => {
    expect(calculateMonthlyPersonalRevenue(sharedInput)).toBe(950);
  });

  it('counts one delivered €94 package session plus €200 of personal single sessions, without Reload income', () => {
    const ledger: FinanceLedgerEntry[] = [
      {
        id: 'ledger-1',
        user_id: 'client-1',
        delta: 1,
        reason: 'session',
        created_at: '2026-12-12T10:00:00Z',
        package_id: 'pkg-1',
      },
      {
        id: 'ledger-refund',
        user_id: 'client-1',
        delta: -1,
        reason: 'refund',
        created_at: '2026-12-13T10:00:00Z',
        package_id: 'pkg-1',
      },
    ];

    expect(calculateEarnedPersonalRevenue({ ...sharedInput, ledger })).toBe(294);
  });

  it('forecasts five recurring personal sessions at €94 plus €200 of single sessions, without Reload income', () => {
    const sessions: FinanceSessionRecord[] = [
      {
        id: 'session-1',
        user_id: 'client-1',
        session_date: '2026-12-03',
        is_recurring: true,
        is_deducted: false,
        notes: null,
      },
    ];

    expect(calculateExpectedPersonalRevenue({ ...sharedInput, sessions })).toBe(670);
  });
});

describe('monthly profit after expenses', () => {
  const expenses = [
    {
      id: 'expense-1', trainer_user_id: 'trainer-1', title: 'Gym rent', amount: 150.5,
      expense_date: '2026-12-01', created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z',
    },
    {
      id: 'expense-2', trainer_user_id: 'trainer-1', title: 'Equipment', amount: 49.5,
      expense_date: '2026-12-31', created_at: '2026-12-31T10:00:00Z', updated_at: '2026-12-31T10:00:00Z',
    },
    {
      id: 'expense-3', trainer_user_id: 'trainer-1', title: 'Next month rent', amount: 500,
      expense_date: '2027-01-01', created_at: '2027-01-01T10:00:00Z', updated_at: '2027-01-01T10:00:00Z',
    },
  ];

  it('adds the two December expenses and excludes January', () => {
    expect(sumMonthlyExpenses(expenses, monthStart, monthEnd)).toBe(200);
  });

  it('calculates €1,000 personal income minus €200 expenses as €800 profit', () => {
    expect(calculateMonthlyProfit(1000, 200)).toBe(800);
  });

  it('keeps a loss visible instead of replacing it with zero', () => {
    expect(calculateMonthlyProfit(100, 150.25)).toBe(-50.25);
  });
});

describe('next-month forecast visibility', () => {
  const now = new Date('2026-12-08T12:00:00Z');

  it('shows the forecast for January 2027', () => {
    expect(shouldShowExpectedRevenue(new Date(2027, 0, 1), now)).toBe(true);
  });

  it('hides the forecast for the current month', () => {
    expect(shouldShowExpectedRevenue(new Date(2026, 11, 1), now)).toBe(false);
  });

  it('hides the forecast for months beyond the next month', () => {
    expect(shouldShowExpectedRevenue(new Date(2027, 1, 1), now)).toBe(false);
  });

  it('uses the Cyprus month at a UTC year boundary', () => {
    const cyprusNewYear = new Date('2026-12-31T22:30:00Z');
    expect(shouldShowExpectedRevenue(new Date(2027, 1, 1), cyprusNewYear)).toBe(true);
  });
});

describe('Unlimited membership in finance totals', () => {
  const membership: FinancePackageRecord = {
    id: 'pkg-unlimited',
    user_id: 'client-1',
    total_sessions: 0,
    used_sessions: 0,
    is_active: true,
    purchased_at: '2026-12-05T10:00:00Z',
    package_name: 'Unlimited Personal Training',
    price_paid: null,
    package_type: 'unlimited',
    activated_at: '2026-12-06T08:00:00Z',
  };
  const input = { packages: [membership], noPackageSessionCounts: {}, profiles, monthStart, monthEnd };

  it('counts the membership once at €1490, however many sessions were held under it', () => {
    const ledger: FinanceLedgerEntry[] = [1, 2, 3].map(i => ({
      id: `u-${i}`, user_id: 'client-1', delta: 0, reason: 'unlimited_session',
      created_at: `2026-12-1${i}T10:00:00Z`, package_id: 'pkg-unlimited',
    }));
    expect(calculateMonthlyPersonalRevenue(input)).toBe(1490);
    expect(calculateEarnedPersonalRevenue({ ...input, ledger })).toBe(1490);
  });

  it('adds nothing per session to the forecast', () => {
    const sessions: FinanceSessionRecord[] = [
      { id: 's-1', user_id: 'client-1', session_date: '2026-12-15', is_recurring: false, is_deducted: false, notes: null },
    ];
    expect(calculateExpectedPersonalRevenue({ ...input, sessions })).toBe(0);
  });
});
