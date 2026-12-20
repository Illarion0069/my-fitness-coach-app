import { useEffect, useMemo, useState } from 'react';
import { Infinity as InfinityIcon, Loader2, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  UNLIMITED_LEDGER_REASON, UNLIMITED_NAME, UNLIMITED_PRICE, UNLIMITED_TYPE,
  cyprusDate, unlimitedDaysLeft, unlimitedPeriod, unlimitedState,
} from '../../supabase/functions/_shared/unlimitedMembership';

export interface MembershipRow {
  id: string;
  user_id: string;
  package_type?: string | null;
  activated_at?: string | null;
  is_active: boolean;
  price_paid: number | null;
  created_at?: string | null;
}

interface Props {
  userId: string;
  memberships: MembershipRow[];
  lang: string;
  onChange: () => void;
}

/**
 * Trainer controls for the Unlimited membership: assign, activate, renew, see the
 * period and the sessions held. There is deliberately no balance, no +/− and no way
 * to move the dates — the database fixes the period at activation.
 */
const UnlimitedMembershipPanel = ({ userId, memberships, lang, onChange }: Props) => {
  const en = lang === 'en';
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [price, setPrice] = useState(String(UNLIMITED_PRICE));
  const [held, setHeld] = useState<Record<string, number>>({});
  const today = cyprusDate();

  const rows = useMemo(
    () => [...memberships].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))),
    [memberships],
  );
  const active = rows.find(r => unlimitedState(r, today) === 'active') ?? null;
  const pending = rows.filter(r => unlimitedState(r, today) === 'pending');
  const ended = rows.filter(r => unlimitedState(r, today) === 'expired');
  const ids = rows.map(r => r.id).join(',');

  useEffect(() => {
    if (!ids) { setHeld({}); return; }
    let alive = true;
    supabase
      .from('session_ledger')
      .select('package_id')
      .eq('user_id', userId)
      .eq('reason', UNLIMITED_LEDGER_REASON)
      .limit(1000)
      .then(({ data }) => {
        if (!alive) return;
        const counts: Record<string, number> = {};
        (data || []).forEach((r: { package_id: string }) => { counts[r.package_id] = (counts[r.package_id] || 0) + 1; });
        setHeld(counts);
      });
    return () => { alive = false; };
  }, [ids, userId]);

  const fmt = (date: string) =>
    new Date(`${date}T12:00:00`).toLocaleDateString(en ? 'en-GB' : 'ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
  const periodText = (row: MembershipRow) => {
    const p = unlimitedPeriod(row);
    return p ? `${fmt(p.firstDay)} – ${fmt(p.lastDay)}` : '';
  };
  const heldText = (row: MembershipRow) => {
    const n = held[row.id] || 0;
    return en ? `${n} session${n === 1 ? '' : 's'} held` : `проведено занятий: ${n}`;
  };

  const run = async (action: () => PromiseLike<{ error: { message: string } | null }>, done: string) => {
    setBusy(true);
    const { error } = await action();
    setBusy(false);
    setConfirm(null);
    if (error) {
      toast({ title: en ? 'Error' : 'Ошибка', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: done });
    onChange();
  };

  const assign = (activateNow: boolean) => run(
    () => supabase.from('client_packages').insert({
      user_id: userId,
      package_name: UNLIMITED_NAME,
      package_type: UNLIMITED_TYPE,
      total_sessions: 0,
      price_paid: price.trim() ? Number(price) : null,
      activated_at: activateNow ? new Date().toISOString() : null,
    }),
    activateNow
      ? (en ? 'Unlimited activated for 30 days' : 'Безлимит активирован на 30 дней')
      : (en ? 'Unlimited assigned — not activated yet' : 'Безлимит назначен — пока не активирован'),
  );

  const activate = (row: MembershipRow) => run(
    () => supabase.from('client_packages').update({ activated_at: new Date().toISOString() }).eq('id', row.id),
    en ? 'Unlimited activated for 30 days' : 'Безлимит активирован на 30 дней',
  );

  const remove = (row: MembershipRow) => run(
    () => supabase.from('client_packages').delete().eq('id', row.id),
    en ? 'Membership removed' : 'Абонемент удалён',
  );

  const smallBtn = 'text-[11px] font-bold py-1.5 px-2.5 rounded-lg transition-colors disabled:opacity-40';
  const renewing = ended.length > 0 || !!active;

  /** Two taps: the first asks, the second does it — an activation cannot be undone or moved. */
  const twoTap = (key: string, label: string, ask: string, act: () => void, primary = true, disabled = false) => (
    confirm === key ? (
      <span className="flex flex-1 items-center gap-1.5">
        <button type="button" disabled={busy} onClick={act} className={`${smallBtn} flex-1 bg-primary text-primary-foreground`}>
          {busy ? <Loader2 className="mx-auto h-3.5 w-3.5 animate-spin" /> : ask}
        </button>
        <button type="button" disabled={busy} onClick={() => setConfirm(null)} className={`${smallBtn} bg-secondary text-foreground`}>
          {en ? 'No' : 'Нет'}
        </button>
      </span>
    ) : (
      <button
        type="button"
        disabled={busy || disabled}
        onClick={() => setConfirm(key)}
        className={`${smallBtn} flex-1 ${primary ? 'bg-primary text-primary-foreground' : 'border border-border bg-background text-foreground hover:border-foreground'}`}
      >
        {label}
      </button>
    )
  );

  const deleteBtn = (row: MembershipRow) => (
    confirm === `del-${row.id}` ? (
      <button type="button" disabled={busy} onClick={() => remove(row)} className={`${smallBtn} bg-destructive/15 text-destructive`}>
        {en ? 'Delete?' : 'Удалить?'}
      </button>
    ) : (
      <button
        type="button"
        onClick={() => setConfirm(`del-${row.id}`)}
        aria-label={en ? 'Delete membership' : 'Удалить абонемент'}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-destructive/10 text-destructive transition-colors hover:bg-destructive/20"
      >
        <Trash2 className="h-3 w-3" />
      </button>
    )
  );

  return (
    <div className="space-y-2" data-testid="unlimited-panel">
      <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
        <InfinityIcon className="h-3 w-3" aria-hidden />
        {en ? 'Unlimited · 1,490 € / 30 days' : 'Безлимит · 1 490 € / 30 дней'}
      </p>

      {active && (
        <div className="rounded-xl bg-secondary/50 p-3" data-testid="unlimited-active">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold">
                {en ? 'Active' : 'Активен'} · {en
                  ? `${unlimitedDaysLeft(active, today)} of 30 days left`
                  : `осталось дней: ${unlimitedDaysLeft(active, today)} из 30`}
              </p>
              <p className="text-[10px] tabular-nums text-muted-foreground">{periodText(active)}</p>
              <p className="text-[10px] text-muted-foreground">
                {heldText(active)}{active.price_paid != null ? ` · €${active.price_paid}` : ''}
              </p>
            </div>
            {deleteBtn(active)}
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round((unlimitedDaysLeft(active, today) / 30) * 100)}%` }} />
          </div>
          <p className="mt-2 text-[10px] leading-snug text-muted-foreground">
            {en
              ? 'No balance and no deductions: cancellations, late cancellations and missed sessions change nothing. The end date is fixed and ends automatically.'
              : 'Без остатка и списаний: отмены, поздние отмены и пропуски ничего не меняют. Дата окончания фиксирована, абонемент завершится сам.'}
          </p>
        </div>
      )}

      {pending.map(row => (
        <div key={row.id} className="rounded-xl border border-border p-3" data-testid="unlimited-pending">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold">{en ? 'Assigned — not activated' : 'Назначен — не активирован'}</p>
              <p className="text-[10px] text-muted-foreground">
                {active
                  ? (en ? 'Activate it when the current one ends: periods are never added together.' : 'Активируйте, когда закончится текущий: сроки не складываются.')
                  : (en ? 'The 30 days start on the day you activate it.' : '30 дней начнутся в день активации.')}
                {row.price_paid != null ? ` · €${row.price_paid}` : ''}
              </p>
            </div>
            {deleteBtn(row)}
          </div>
          <div className="mt-2 flex gap-1.5">
            {twoTap(
              `act-${row.id}`,
              en ? 'Activate today' : 'Активировать сегодня',
              en ? 'Start 30 days now?' : 'Запустить 30 дней?',
              () => activate(row),
              true,
              !!active,
            )}
          </div>
        </div>
      ))}

      {!active && pending.length === 0 && ended[0] && (
        <p className="px-1 text-[11px] text-destructive" data-testid="unlimited-ended">
          {en ? `Ended ${fmt(unlimitedPeriod(ended[0])!.lastDay)} — not renewed` : `Закончился ${fmt(unlimitedPeriod(ended[0])!.lastDay)} — не продлён`}
        </p>
      )}

      {pending.length === 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="number"
            min={0}
            step={1}
            value={price}
            onChange={e => setPrice(e.target.value)}
            aria-label={en ? 'Amount paid, €' : 'Оплачено, €'}
            className="w-20 rounded-lg border border-input bg-background px-2 py-1.5 text-xs focus:border-foreground focus:outline-none"
          />
          {!active && twoTap(
            'assign-now',
            renewing ? (en ? 'Renew & activate' : 'Продлить и активировать') : (en ? 'Assign & activate' : 'Назначить и активировать'),
            en ? 'Start 30 days now?' : 'Запустить 30 дней?',
            () => assign(true),
          )}
          {twoTap(
            'assign-later',
            renewing ? (en ? 'Renew, activate later' : 'Продлить, активировать позже') : (en ? 'Assign, activate later' : 'Назначить, активировать позже'),
            en ? 'Assign?' : 'Назначить?',
            () => assign(false),
            false,
          )}
        </div>
      )}

      {ended.length > 0 && (
        <ul className="space-y-1" data-testid="unlimited-history">
          {ended.map(row => (
            <li key={row.id} className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
              <span className="tabular-nums">{periodText(row)} · {heldText(row)}</span>
              {deleteBtn(row)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default UnlimitedMembershipPanel;
