import { unlimitedState } from '../../supabase/functions/_shared/unlimitedMembership';
import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { DollarSign, TrendingUp, Users, Calendar, ChevronLeft, ChevronRight, Activity, Receipt, Plus, Trash2 } from 'lucide-react';
import { format, startOfMonth, endOfMonth, subMonths, addMonths, eachWeekOfInterval, eachDayOfInterval, getDay } from 'date-fns';
import { ru } from 'date-fns/locale';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import {
  calculateEarnedPersonalRevenue,
  calculateExpectedPersonalRevenue,
  calculateMonthlyPersonalRevenue,
  calculateMonthlyProfit,
  sumMonthlyExpenses,
  getPackagePrice,
  isFreeClient,
  isPayPerSession,
  shouldShowExpectedRevenue,
  type FinanceExpenseRecord as ExpenseRecord,
  type FinanceLedgerEntry as LedgerEntry,
  type FinancePackageRecord as PackageRecord,
  type FinanceProfileRecord as ProfileRecord,
  type FinanceSessionRecord as SessionRecord,
} from '@/lib/financeCalculations';

interface FinanceStatsViewProps {
  lang: 'en' | 'ru';
}

interface BlockRecord {
  id: string;
  block_type: string;
  block_date: string | null;
  block_time: string;
  duration_minutes: number;
  is_recurring: boolean;
  recurrence_day: number | null;
  title: string | null;
  recurring_exceptions: string[];
}

const RELOAD_RATE_PER_CLASS = 25;

function cyprusToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Nicosia',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

const FinanceStatsView = ({ lang }: FinanceStatsViewProps) => {
  const { user } = useAuth();
  const [packages, setPackages] = useState<PackageRecord[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [blocks, setBlocks] = useState<BlockRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(cyprusToday);
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [expenseError, setExpenseError] = useState('');
  const [detail, setDetail] = useState<'revenue' | 'profit' | 'expected' | 'expenses' | 'sessions' | null>(null);

  useEffect(() => {
    const fetch = async () => {
      const [{ data: pkgs }, { data: ldg }, { data: sess }, { data: profs }, { data: blks }, { data: exp }] = await Promise.all([
        supabase.from('client_packages').select('*').order('purchased_at', { ascending: false }),
        supabase.from('session_ledger').select('*').order('created_at', { ascending: false }),
        supabase.from('scheduled_sessions').select('id, user_id, session_date, is_recurring, is_deducted, notes'),
        supabase.from('profiles').select('user_id, full_name, archived_at'),
        supabase.from('trainer_blocks').select('id, block_type, block_date, block_time, duration_minutes, is_recurring, recurrence_day, title, recurring_exceptions'),
        supabase.from('trainer_expenses').select('*').order('expense_date', { ascending: false }),
      ]);
      setPackages((pkgs || []) as PackageRecord[]);
      setLedger((ldg || []) as LedgerEntry[]);
      setSessions((sess || []) as SessionRecord[]);
      setProfiles((profs || []) as ProfileRecord[]);
      setBlocks((blks || []) as BlockRecord[]);
      setExpenses((exp || []) as ExpenseRecord[]);
      setLoading(false);
    };
    fetch();
  }, []);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);

  // Reload (group classes) details for this month — €25/class
  // Match block_type='reload' OR title containing 'reload' (legacy blocks)
  const reloadDetails = useMemo(() => {
    const reloadBlocks = blocks.filter(b =>
      b.block_type === 'reload' || (b.title && b.title.toLowerCase().includes('reload'))
    );
    const today = new Date();
    today.setHours(0, 0, 0, 0); // start of today — today's classes are NOT yet "done"
    const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

    const items: { title: string; hours: number; revenue: number; doneCount: number; totalCount: number }[] = [];
    let totalClasses = 0;
    let doneClasses = 0;

    reloadBlocks.forEach(b => {
      const label = b.title || 'Reload';
      const classesPerBlock = Math.round(b.duration_minutes / 60);
      if (b.is_recurring && b.recurrence_day != null) {
        const exceptions = new Set((b.recurring_exceptions || []).map(d => String(d)));
        const occurrences = daysInMonth.filter(d => getDay(d) === b.recurrence_day && !exceptions.has(format(d, 'yyyy-MM-dd')));
        const doneOccurrences = occurrences.filter(d => d < today);
        const total = classesPerBlock * occurrences.length;
        const done = classesPerBlock * doneOccurrences.length;
        totalClasses += total;
        doneClasses += done;
        items.push({
          title: label,
          hours: total,
          revenue: total * RELOAD_RATE_PER_CLASS,
          doneCount: done,
          totalCount: total,
        });
      } else if (b.block_date) {
        const d = new Date(b.block_date + 'T00:00:00');
        if (d >= monthStart && d <= monthEnd) {
          const isDone = d < today;
          totalClasses += classesPerBlock;
          if (isDone) doneClasses += classesPerBlock;
          items.push({
            title: label,
            hours: classesPerBlock,
            revenue: classesPerBlock * RELOAD_RATE_PER_CLASS,
            doneCount: isDone ? classesPerBlock : 0,
            totalCount: classesPerBlock,
          });
        }
      }
    });

    return {
      items,
      totalHours: totalClasses,
      totalRevenue: totalClasses * RELOAD_RATE_PER_CLASS,
      doneHours: doneClasses,
      doneRevenue: doneClasses * RELOAD_RATE_PER_CLASS,
    };
  }, [blocks, monthStart, monthEnd]);

  const reloadRevenue = reloadDetails.totalRevenue;
  const reloadHours = reloadDetails.totalHours;

  // Helper: get no-package sessions delivered this month (from scheduled_sessions, not ledger)
  const noPackageMonthSessions = useMemo(() => {
    // Find users who have sessions in calendar but NO packages at all
    const usersWithPkgs = new Set(packages.map(p => p.user_id));
    
    return sessions.filter(s => {
      if (usersWithPkgs.has(s.user_id)) return false; // has a package, handled by ledger
      if (s.is_recurring) return false; // recurring without package — count separately below
      const d = new Date(s.session_date + 'T00:00:00');
      return d >= monthStart && d <= monthEnd;
    });
  }, [sessions, packages, monthStart, monthEnd]);

  // Recurring sessions for no-package users this month
  const noPackageRecurringSessions = useMemo(() => {
    const usersWithPkgs = new Set(packages.map(p => p.user_id));
    const recurring = sessions.filter(s => !usersWithPkgs.has(s.user_id) && s.is_recurring);
    const weeksInMonth = eachWeekOfInterval({ start: monthStart, end: monthEnd }, { weekStartsOn: 1 }).length;
    
    const perUser: Record<string, number> = {};
    recurring.forEach(s => {
      perUser[s.user_id] = (perUser[s.user_id] || 0) + weeksInMonth;
    });
    return perUser;
  }, [sessions, packages, monthStart, monthEnd]);

  // All no-package session counts per user
  const noPackageSessionCounts = useMemo(() => {
    const counts: Record<string, number> = { ...noPackageRecurringSessions };
    noPackageMonthSessions.forEach(s => {
      counts[s.user_id] = (counts[s.user_id] || 0) + 1;
    });
    return counts;
  }, [noPackageMonthSessions, noPackageRecurringSessions]);

  // Personal-training sales only; Reload stays in its own separate row.
  const monthlyRevenue = useMemo(() => calculateMonthlyPersonalRevenue({
    packages,
    noPackageSessionCounts,
    profiles,
    monthStart,
    monthEnd,
  }), [packages, noPackageSessionCounts, profiles, monthStart, monthEnd]);

  // Total sessions delivered this month
  const sessionsDelivered = useMemo(() => {
    const ledgerSessions = ledger.filter(e => {
      const d = new Date(e.created_at);
      return d >= monthStart && d <= monthEnd && (e.delta > 0 || e.reason === 'unlimited_session');
    }).length;

    const noPackageTotal = Object.values(noPackageSessionCounts).reduce((s, c) => s + c, 0);
    return ledgerSessions + noPackageTotal;
  }, [ledger, noPackageSessionCounts, monthStart, monthEnd]);

  // Personal-training income delivered this month, without group classes.
  const earnedRevenue = useMemo(() => calculateEarnedPersonalRevenue({
    ledger,
    packages,
    noPackageSessionCounts,
    profiles,
    monthStart,
    monthEnd,
  }), [ledger, packages, noPackageSessionCounts, profiles, monthStart, monthEnd]);

  const monthExpenses = useMemo(() => {
    const startKey = format(monthStart, 'yyyy-MM-dd');
    const endKey = format(monthEnd, 'yyyy-MM-dd');
    return expenses
      .filter(expense => expense.expense_date >= startKey && expense.expense_date <= endKey)
      .sort((a, b) => b.expense_date.localeCompare(a.expense_date) || b.created_at.localeCompare(a.created_at));
  }, [expenses, monthStart, monthEnd]);
  const expensesTotal = useMemo(
    () => sumMonthlyExpenses(expenses, monthStart, monthEnd),
    [expenses, monthStart, monthEnd],
  );
  const monthlyProfit = calculateMonthlyProfit(earnedRevenue, expensesTotal);
  const formatMoney = (value: number) => `€${value.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-GB', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

  const addExpense = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) return;
    const amount = Number(expenseAmount.replace(',', '.'));
    if (!expenseTitle.trim() || !Number.isFinite(amount) || amount <= 0 || !expenseDate) {
      setExpenseError(lang === 'en' ? 'Enter a name, a positive amount and a date.' : 'Укажите название, положительную сумму и дату.');
      return;
    }

    setExpenseSaving(true);
    setExpenseError('');
    const { data, error } = await supabase.from('trainer_expenses').insert({
      trainer_user_id: user.id,
      title: expenseTitle.trim(),
      amount,
      expense_date: expenseDate,
    }).select().single();

    if (error) {
      setExpenseError(lang === 'en' ? 'Could not save the expense. Please try again.' : 'Не удалось сохранить расход. Попробуйте ещё раз.');
    } else {
      setExpenses(current => [data as ExpenseRecord, ...current]);
      setExpenseTitle('');
      setExpenseAmount('');
      setShowExpenseForm(false);
    }
    setExpenseSaving(false);
  };

  const deleteExpense = async (expense: ExpenseRecord) => {
    const confirmed = window.confirm(lang === 'en'
      ? `Delete expense “${expense.title}”?`
      : `Удалить расход «${expense.title}»?`);
    if (!confirmed) return;

    setExpenseError('');
    const { error } = await supabase.from('trainer_expenses').delete().eq('id', expense.id);
    if (error) {
      setExpenseError(lang === 'en' ? 'Could not delete the expense. Please try again.' : 'Не удалось удалить расход. Попробуйте ещё раз.');
      return;
    }
    setExpenses(current => current.filter(item => item.id !== expense.id));
  };

  // Expected personal-training income, shown only for the next calendar month.
  const expectedMonthlyRevenue = useMemo(() => calculateExpectedPersonalRevenue({
    packages,
    sessions,
    noPackageSessionCounts,
    profiles,
    monthStart,
    monthEnd,
  }), [packages, sessions, noPackageSessionCounts, profiles, monthStart, monthEnd]);
  const showExpectedRevenue = shouldShowExpectedRevenue(currentMonth, new Date());

  // Active clients count (including no-package)
  // Archived clients — excluded from the active list entirely
  const archivedUserIds = useMemo(() =>
    new Set(profiles.filter(p => p.archived_at).map(p => p.user_id)),
  [profiles]);

  const activeClientsCount = useMemo(() => {
    const pkgClients = new Set(packages.filter(p => p.is_active).map(p => p.user_id));
    Object.keys(noPackageSessionCounts).forEach(id => pkgClients.add(id));
    archivedUserIds.forEach(id => pkgClients.delete(id));
    return pkgClients.size;
  }, [packages, noPackageSessionCounts, archivedUserIds]);

  // Client frequency stats — include no-package clients
  const clientFrequency = useMemo(() => {
    const perClient: Record<string, number> = {};

    // From ledger (package clients)
    ledger.filter(e => {
      const d = new Date(e.created_at);
      return d >= monthStart && d <= monthEnd && (e.delta > 0 || e.reason === 'unlimited_session');
    }).forEach(e => {
      perClient[e.user_id] = (perClient[e.user_id] || 0) + 1;
    });

    // From no-package clients
    Object.entries(noPackageSessionCounts).forEach(([userId, count]) => {
      perClient[userId] = (perClient[userId] || 0) + count;
    });

    // Include active-package clients even with 0 sessions this month
    packages.filter(p => p.is_active).forEach(p => {
      if (perClient[p.user_id] === undefined) perClient[p.user_id] = 0;
    });

    const entries = Object.entries(perClient)
      .filter(([userId]) => !archivedUserIds.has(userId))
      .map(([userId, count]) => {
        const name = profiles.find(p => p.user_id === userId)?.full_name || '?';
        return {
          userId,
          name,
          count,
          isFree: isFreeClient(name),
          isPayPerSession: isPayPerSession(name),
        };
      })
      .sort((a, b) => b.count - a.count);

    const withSessions = entries.filter(e => e.count > 0);
    const total = entries.reduce((s, e) => s + e.count, 0);
    const avg = withSessions.length > 0 ? (total / withSessions.length).toFixed(1) : '0';

    return { entries, avg, total };
  }, [ledger, noPackageSessionCounts, packages, profiles, monthStart, monthEnd, archivedUserIds]);


  // Packages sold this month
  const packagesSold = useMemo(() => {
    return packages
      .filter(p => {
        const d = new Date(p.purchased_at);
        return d >= monthStart && d <= monthEnd;
      })
      .map(p => ({
        ...p,
        clientName: profiles.find(pr => pr.user_id === p.user_id)?.full_name || '?',
        price: getPackagePrice(p),
      }))
      .sort((a, b) => new Date(b.purchased_at).getTime() - new Date(a.purchased_at).getTime());
  }, [packages, profiles, monthStart, monthEnd]);

  const monthLabel = format(currentMonth, 'LLLL yyyy', { locale: lang === 'ru' ? ru : undefined });

  if (loading) return <div className="p-6 text-center text-sm text-muted-foreground">{lang === 'en' ? 'Loading…' : 'Загрузка…'}</div>;

  return (
    <div className="space-y-3 lg:space-y-4">
      {/* Month selector */}
      <div className="flex items-center justify-between gap-3 lg:mx-auto lg:max-w-xs">
        <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} aria-label={lang === 'en' ? 'Previous month' : 'Предыдущий месяц'} className="flex h-10 w-10 items-center justify-center text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <h2 className="font-heading text-base font-bold capitalize leading-none tabular-nums">{monthLabel}</h2>
        <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} aria-label={lang === 'en' ? 'Next month' : 'Следующий месяц'} className="flex h-10 w-10 items-center justify-center text-muted-foreground hover:text-foreground transition-colors">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Key metrics grid — denser */}
      <div className={`grid grid-cols-2 gap-2 md:grid-cols-3 lg:gap-3 ${showExpectedRevenue ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
        <MetricCard
          onClick={() => setDetail(detail === 'revenue' ? null : 'revenue')}
          active={detail === 'revenue'}
          icon={<DollarSign className="w-3.5 h-3.5" />}
          label={lang === 'en' ? 'Revenue · personal' : 'Оборот · персональные'}
          value={`€${monthlyRevenue.toLocaleString()}`}
          color="text-success"
          bgColor="bg-success/10"
        />
        <MetricCard
          onClick={() => setDetail(detail === 'profit' ? null : 'profit')}
          active={detail === 'profit'}
          icon={<TrendingUp className="w-3.5 h-3.5" />}
          label={lang === 'en' ? 'Monthly profit · personal' : 'Прибыль за месяц · персональные'}
          value={formatMoney(monthlyProfit)}
          sub={`${formatMoney(earnedRevenue)} − ${formatMoney(expensesTotal)} ${lang === 'en' ? 'expenses' : 'расходов'}`}
          color="text-info"
          bgColor="bg-info/10"
        />
        {showExpectedRevenue && (
          <MetricCard
            onClick={() => setDetail(detail === 'expected' ? null : 'expected')}
            active={detail === 'expected'}
            icon={<Calendar className="w-3.5 h-3.5" />}
            label={lang === 'en' ? 'Expected income' : 'Ожидаемый доход'}
            value={`€${expectedMonthlyRevenue.toLocaleString()}`}
            color="text-warning"
            bgColor="bg-warning/10"
          />
        )}
        <MetricCard
          onClick={() => setDetail(detail === 'expenses' ? null : 'expenses')}
          active={detail === 'expenses'}
          icon={<Receipt className="w-3.5 h-3.5" />}
          label={lang === 'en' ? 'Expenses' : 'Расходы'}
          value={formatMoney(expensesTotal)}
          color="text-destructive"
          bgColor="bg-destructive/10"
        />
        <MetricCard
          onClick={() => setDetail(detail === 'sessions' ? null : 'sessions')}
          active={detail === 'sessions'}
          icon={<Activity className="w-3.5 h-3.5" />}
          label={lang === 'en' ? 'Sessions' : 'Тренировок'}
          value={String(sessionsDelivered)}
          sub={`${clientFrequency.avg} ${lang === 'en' ? 'avg/client' : 'ср/клиент'}`}
          color="text-chart-3"
          bgColor="bg-chart-3/10"
        />
        {reloadDetails.items.length > 0 && (
          <div className={`col-span-2 bg-card border border-border p-2.5 lg:p-3 flex items-center gap-3 md:col-span-3 ${showExpectedRevenue ? 'lg:col-span-5' : 'lg:col-span-4'}`}>
            <div className="w-8 h-8 rounded-lg bg-calendar-reload/10 flex items-center justify-center text-calendar-reload shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] text-muted-foreground">Reload {lang === 'en' ? '(group classes)' : '(групповые)'}</p>
              <p className="font-heading text-base font-bold leading-tight tabular-nums text-calendar-reload">
                €{reloadDetails.doneRevenue}<span className="text-muted-foreground font-normal text-xs"> / €{reloadRevenue}</span>
              </p>
            </div>
            <p className="text-[11px] leading-relaxed tabular-nums text-muted-foreground shrink-0 text-right">
              {reloadDetails.doneHours}/{reloadHours} {lang === 'en' ? 'h' : 'ч'}<br/>
              €{RELOAD_RATE_PER_CLASS}/{lang === 'en' ? 'class' : 'занятие'}
            </p>
          </div>
        )}
      </div>

      {detail && (detail !== 'expected' || showExpectedRevenue) && (
        <section aria-label={lang === 'en' ? 'Finance details' : 'Детали финансов'} className="border-y border-border py-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">
              {(lang === 'en'
                ? { revenue: 'Personal-training revenue', profit: 'Monthly profit', expected: 'Expected personal income', expenses: 'Monthly expenses', sessions: 'Sessions by client' }
                : { revenue: 'Оборот с персональных тренировок', profit: 'Прибыль за месяц', expected: 'Ожидаемый доход с персональных тренировок', expenses: 'Расходы за месяц', sessions: 'Тренировки по клиентам' })[detail]}
            </h3>
            <Button variant="ghost" size="sm" onClick={() => setDetail(null)}>{lang === 'en' ? 'Close' : 'Закрыть'}</Button>
          </div>
          {detail === 'profit' && (
            <dl className="grid gap-3 sm:grid-cols-3 text-sm">
              <div><dt className="text-muted-foreground">{lang === 'en' ? 'Personal income' : 'Доход с персональных'}</dt><dd className="font-heading text-base font-bold mt-0.5 tabular-nums">{formatMoney(earnedRevenue)}</dd></div>
              <div><dt className="text-muted-foreground">{lang === 'en' ? 'Expenses' : 'Расходы'}</dt><dd className="font-heading text-base font-bold mt-0.5 tabular-nums">−{formatMoney(expensesTotal)}</dd></div>
              <div><dt className="text-muted-foreground">{lang === 'en' ? 'Profit' : 'Прибыль'}</dt><dd className="font-heading text-base font-bold mt-0.5 tabular-nums">{formatMoney(monthlyProfit)}</dd></div>
            </dl>
          )}
          {detail === 'expected' && <p className="text-sm">{monthLabel} · <strong>{formatMoney(expectedMonthlyRevenue)}</strong></p>}
          {detail === 'revenue' && (
            <div className="space-y-2 text-sm">
              <p className="font-heading text-base font-bold tabular-nums">{formatMoney(monthlyRevenue)}</p>
              {packagesSold.map(pkg => <div key={pkg.id} className="flex justify-between gap-4"><span>{pkg.clientName} · {pkg.package_name}</span><span className="shrink-0 tabular-nums">{formatMoney(pkg.price)}</span></div>)}
            </div>
          )}
          {detail === 'expenses' && (
            <div className="space-y-2 text-sm">
              {monthExpenses.length ? monthExpenses.map(expense => <div key={expense.id} className="flex justify-between gap-4"><span>{expense.title} · {format(new Date(`${expense.expense_date}T12:00:00`), 'd MMM', { locale: lang === 'ru' ? ru : undefined })}</span><span className="shrink-0 tabular-nums">{formatMoney(Number(expense.amount))}</span></div>) : <p className="text-muted-foreground">{lang === 'en' ? 'No expenses this month' : 'В этом месяце расходов нет'}</p>}
            </div>
          )}
          {detail === 'sessions' && (
            <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3 text-sm">
              {clientFrequency.entries.map(client => <div key={client.userId} className="flex justify-between gap-3"><span className="min-w-0 truncate">{client.name}</span><span className="tabular-nums font-semibold">{client.count}</span></div>)}
            </div>
          )}
        </section>
      )}

      <div className="space-y-4 lg:grid lg:grid-cols-3 lg:items-start lg:gap-4 lg:space-y-0">
      {/* Expenses */}
      <div className="bg-card border border-border p-3 lg:p-4">
        <div className="flex items-center justify-between gap-3 mb-1">
          <h3 className="text-[13px] font-semibold flex items-center gap-2 tabular-nums">
            <Receipt className="w-4 h-4 text-destructive" />
            {lang === 'en' ? 'Expenses' : 'Расходы'} · {formatMoney(expensesTotal)}
          </h3>
          <button
            type="button"
            onClick={() => {
              if (!showExpenseForm) {
                const today = cyprusToday();
                const selectedMonthKey = format(currentMonth, 'yyyy-MM');
                setExpenseDate(today.startsWith(selectedMonthKey) ? today : `${selectedMonthKey}-01`);
              }
              setShowExpenseForm(current => !current);
              setExpenseError('');
            }}
            className="inline-flex h-9 shrink-0 items-center gap-1 px-1 text-xs font-semibold text-foreground underline-offset-4 hover:underline transition-colors"
          >
            <Plus className={`w-3.5 h-3.5 transition-transform ${showExpenseForm ? 'rotate-45' : ''}`} />
            {showExpenseForm
              ? (lang === 'en' ? 'Cancel' : 'Отмена')
              : (lang === 'en' ? 'Add' : 'Добавить')}
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground mb-2">
          {lang === 'en'
            ? 'For example: gym rent, taxes or equipment. Expenses reduce monthly profit.'
            : 'Например: аренда зала, налоги или оборудование. Расходы уменьшают прибыль за месяц.'}
        </p>

        {showExpenseForm && (
          <form onSubmit={addExpense} className="grid grid-cols-2 gap-2 mb-3 border-y border-border py-3">
            <label className="col-span-2 text-xs text-muted-foreground">
              {lang === 'en' ? 'Expense name' : 'Название расхода'}
              <input
                value={expenseTitle}
                onChange={event => setExpenseTitle(event.target.value)}
                placeholder={lang === 'en' ? 'Gym rent' : 'Аренда зала'}
                required
                maxLength={120}
                className="mt-1 h-10 w-full bg-background border border-input px-2.5 text-base text-foreground outline-none focus:border-foreground md:text-sm lg:h-9"
              />
            </label>
            <label className="text-xs text-muted-foreground">
              {lang === 'en' ? 'Amount, €' : 'Сумма, €'}
              <input
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                value={expenseAmount}
                onChange={event => setExpenseAmount(event.target.value)}
                placeholder="0.00"
                required
                className="mt-1 h-10 w-full bg-background border border-input px-2.5 text-base text-foreground outline-none focus:border-foreground md:text-sm lg:h-9"
              />
            </label>
            <label className="text-xs text-muted-foreground">
              {lang === 'en' ? 'Date' : 'Дата'}
              <input
                type="date"
                value={expenseDate}
                onChange={event => setExpenseDate(event.target.value)}
                required
                className="mt-1 h-10 w-full bg-background border border-input px-2.5 text-base text-foreground outline-none focus:border-foreground md:text-sm lg:h-9"
              />
            </label>
            <button
              type="submit"
              disabled={expenseSaving}
              className="col-span-2 h-10 bg-primary text-primary-foreground text-[13px] font-semibold disabled:opacity-50 lg:h-9"
            >
              {expenseSaving
                ? (lang === 'en' ? 'Saving…' : 'Сохранение…')
                : (lang === 'en' ? 'Save expense' : 'Сохранить расход')}
            </button>
          </form>
        )}

        {expenseError && <p role="alert" className="text-[11px] text-destructive mb-3">{expenseError}</p>}

        {monthExpenses.length > 0 ? (
          <div className="divide-y divide-border/70">
            {monthExpenses.map(expense => (
              <div key={expense.id} className="flex items-center gap-2 py-2 text-[13px]">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate">{expense.title}</p>
                  <p className="text-[11px] tabular-nums text-muted-foreground">
                    {format(new Date(`${expense.expense_date}T12:00:00`), 'd MMM yyyy', { locale: lang === 'ru' ? ru : undefined })}
                  </p>
                </div>
                <span className="font-semibold shrink-0 tabular-nums">{formatMoney(Number(expense.amount))}</span>
                <button
                  type="button"
                  onClick={() => deleteExpense(expense)}
                  aria-label={lang === 'en' ? `Delete expense ${expense.title}` : `Удалить расход ${expense.title}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center text-muted-foreground hover:text-destructive transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{lang === 'en' ? 'No expenses this month' : 'В этом месяце расходов нет'}</p>
        )}
      </div>

      {/* Active clients */}
      <div className="bg-card border border-border p-3 lg:p-4">
        <div className="flex items-center gap-2 mb-3">
          <Users className="w-4 h-4 text-primary" />
          <h3 className="text-[13px] font-semibold tabular-nums">
            {lang === 'en' ? `Active clients: ${activeClientsCount}` : `Активных клиентов: ${activeClientsCount}`}
          </h3>
        </div>

        {clientFrequency.entries.length > 0 ? (
          <div className="divide-y divide-border/70">
            {clientFrequency.entries.map(e => {
              const unlimited = packages.some(p => p.user_id === e.userId && p.package_type === 'unlimited'
                && unlimitedState(p) === 'active');
              const activePkg = packages.find(p => p.user_id === e.userId && p.is_active && p.package_type !== 'unlimited');
              const hasPackage = !!activePkg;
              const remaining = activePkg ? activePkg.total_sessions - activePkg.used_sessions : null;
              const total = activePkg ? activePkg.total_sessions : null;
              const progress = hasPackage && total ? Math.min(100, ((total - (remaining || 0)) / total) * 100) : 0;

              return (
                <div key={e.userId} className="flex min-h-9 items-center justify-between py-1.5 text-[13px]">
                  <div className="flex items-center gap-1.5 truncate mr-2">
                    <span className="truncate">{e.name}</span>
                    {e.isFree && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground shrink-0">FREE</span>
                    )}
                    {e.isPayPerSession && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/15 text-primary shrink-0">€100</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {unlimited ? (
                      <span className="w-14 text-right font-medium tabular-nums text-muted-foreground" title={lang === 'en' ? 'Unlimited membership' : 'Безлимитный абонемент'}>∞</span>
                    ) : hasPackage ? (
                      <>
                        <div className="w-16 h-1.5 bg-secondary rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${remaining === 0 ? 'bg-destructive' : remaining !== null && remaining <= 2 ? 'bg-warning' : 'bg-primary'}`}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <span className={`w-14 text-right font-medium tabular-nums ${remaining === 0 ? 'text-destructive' : remaining !== null && remaining <= 2 ? 'text-warning' : 'text-muted-foreground'}`}>
                          {remaining}/{total}
                        </span>
                      </>
                    ) : (
                      <span className="text-muted-foreground w-14 text-right text-lg leading-none">∞</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{lang === 'en' ? 'No sessions this month' : 'Нет тренировок в этом месяце'}</p>
        )}
      </div>

      {/* Packages sold */}
      <div className="bg-card border border-border p-3 lg:p-4">
        <h3 className="text-[13px] font-semibold mb-2 flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-success" />
          {lang === 'en' ? 'Packages sold' : 'Проданные пакеты'}
        </h3>
        {packagesSold.length > 0 ? (
          <div className="divide-y divide-border/70">
            {packagesSold.map(p => (
              <div key={p.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                <div className="min-w-0">
                  <p className="font-semibold truncate">{p.clientName}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{p.package_name}</p>
                </div>
                <span className="shrink-0 font-semibold tabular-nums text-success">€{p.price}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{lang === 'en' ? 'No packages sold this month' : 'Нет продаж в этом месяце'}</p>
        )}
      </div>
      </div>
    </div>
  );
};

function MetricCard({ icon, label, value, sub, color, bgColor, onClick, active }: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  color: string;
  bgColor: string;
  onClick: () => void;
  active: boolean;
}) {
  return (
    <Button variant="ghost" onClick={onClick} aria-expanded={active} className={`block h-auto w-full whitespace-normal text-left bg-card border p-2.5 lg:p-3 hover:bg-secondary/40 ${active ? 'border-foreground' : 'border-border'}`}>
      <div className={`w-6 h-6 ${bgColor} flex items-center justify-center ${color} mb-1.5 [&_svg]:h-3.5 [&_svg]:w-3.5`}>
        {icon}
      </div>
      <p className="text-[11px] font-medium text-muted-foreground mb-1 leading-tight flex justify-between gap-2">{label}<ChevronRight className={`h-3 w-3 shrink-0 transition-transform ${active ? 'rotate-90' : ''}`} /></p>
      <p className="font-heading text-lg font-bold leading-none tabular-nums">{value}</p>
      {sub && <p className="text-[11px] tabular-nums text-muted-foreground mt-1 leading-tight">{sub}</p>}
    </Button>
  );
}

export default FinanceStatsView;
