import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Minus, Trash2, Loader2, ArchiveRestore, ChevronDown } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import ClientSchedule from './ClientSchedule';
import ClientTestHistory from './ClientTestHistory';
import BodyMeasurementsInput from './BodyMeasurementsInput';
import BodyMeasurementsView from './BodyMeasurementsView';
import NutritionDiary from './NutritionDiary';
import TrainerClientAchievements from './TrainerClientAchievements';
import SessionLedgerHistory from './SessionLedgerHistory';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import UnlimitedMembershipPanel, { type MembershipRow } from './UnlimitedMembershipPanel';
import { isUnlimitedPrice } from '@/lib/packageAssignment';

interface ClientPackage {
  id: string;
  user_id: string;
  package_name: string;
  total_sessions: number;
  used_sessions: number;
  is_active: boolean;
  price_paid: number | null;
}

interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string;
  archived_at?: string | null;
  archive_reason?: string | null;
  reactivation_sent_at?: string | null;
}

interface Props {
  client: Profile;
  clientPkgs: ClientPackage[];
  /** Unlimited memberships of this client; clientPkgs holds session packages only. */
  memberships?: MembershipRow[];
  lang: string;
  onSessionChange: () => void;
  onAddSession: (pkgId: string, delta: number) => void;
  onDeletePackage: (pkgId: string) => void;
  onCreatePackage: (userId: string, sessions: number, pricePaid: number | null) => void;
  onSendRemaining: () => void;
  onSendRenewal: () => void;
  onDeleteClient?: () => void;
  onArchiveClient?: () => void;
  onUnarchiveClient?: () => void;
}

type TabId = 'overview' | 'nutrition' | 'schedule' | 'body' | 'ledger' | 'tests' | 'info';

// Primary sections — always visible, daily-use for trainer
const primaryTabs: { id: TabId; labelEn: string; labelRu: string }[] = [
  { id: 'overview', labelEn: 'Overview', labelRu: 'Главное' },
  { id: 'info', labelEn: 'Profile', labelRu: 'Анкета' },
  { id: 'nutrition', labelEn: 'Food', labelRu: 'Питание' },
  { id: 'body', labelEn: 'Body', labelRu: 'Замеры' },
];

// Secondary — under "More" on narrow screens, inline on wide ones
const moreTabs: { id: TabId; labelEn: string; labelRu: string }[] = [
  { id: 'schedule', labelEn: 'Schedule', labelRu: 'Расписание' },
  { id: 'ledger', labelEn: 'Session history', labelRu: 'История списаний' },
  { id: 'tests', labelEn: 'Tests', labelRu: 'Тесты' },
];

// Client sheet vocabulary: text navigation with an ink underline, hairline rows, no nested panels.
const navItem = (active: boolean) =>
  `relative h-10 shrink-0 items-center whitespace-nowrap px-1.5 text-[13px] transition-colors after:absolute after:inset-x-1.5 after:-bottom-px after:h-0.5 ${
    active ? 'font-semibold text-foreground after:bg-foreground' : 'font-medium text-muted-foreground hover:text-foreground'
  }`;
const propRow = 'grid grid-cols-[4.75rem_minmax(0,1fr)] items-center';
const propLabel = 'text-xs font-normal text-muted-foreground';
// 16px on phones keeps iOS from zooming into the field
const propInput = 'h-11 rounded-none border-0 bg-transparent px-2 text-base text-foreground placeholder:text-muted-foreground/70 focus-visible:bg-secondary/60 focus-visible:shadow-[inset_0_-2px_0_hsl(var(--foreground))] focus-visible:ring-0 focus-visible:ring-offset-0 md:text-sm lg:h-10';
const disclosure = 'flex h-10 w-full items-center justify-between gap-3 text-left text-[13px] font-medium text-foreground';
const quietBtn = 'inline-flex h-11 shrink-0 items-center justify-center gap-1.5 border border-border px-3 text-[13px] font-semibold text-foreground transition-colors hover:border-foreground disabled:opacity-50 lg:h-9';
const inlineField = 'flex h-11 min-w-0 flex-1 cursor-text items-center gap-2 border border-input px-2.5 transition-colors focus-within:border-foreground focus-within:shadow-[inset_0_-1px_0_hsl(var(--foreground))] lg:h-9';
const inlineInput = 'w-full min-w-0 bg-transparent text-right text-base tabular-nums text-foreground outline-none [appearance:textfield] disabled:cursor-not-allowed md:text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';
const dangerRow = 'flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6';

const ClientDetailAccordion = ({
  client,
  clientPkgs,
  memberships = [],
  lang,
  onSessionChange,
  onAddSession,
  onDeletePackage,
  onCreatePackage,
  onSendRemaining,
  onSendRenewal,
  onDeleteClient,
  onArchiveClient,
  onUnarchiveClient,
}: Props) => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [moreOpen, setMoreOpen] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(min-width: 768px)').matches) return;
    // Keep controls in the normal scroll flow, with room for the expanded choices.
    const frame = window.requestAnimationFrame(() => {
      tabsRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [moreOpen]);
  const [quickBodyOpen, setQuickBodyOpen] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [dangerOpen, setDangerOpen] = useState(false);
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgPrice, setNewPkgPrice] = useState('');
  const newPkgUnlimited = isUnlimitedPrice(newPkgPrice.trim() ? Number(newPkgPrice) : null);
  const [resetPw, setResetPw] = useState('');
  const [resettingPw, setResettingPw] = useState(false);
  const [showResetPw, setShowResetPw] = useState(false);
  const [measurementKey, setMeasurementKey] = useState(0);
  const [calorieGoal, setCalorieGoal] = useState<number | null>(null);
  const [calorieGoalInput, setCalorieGoalInput] = useState('');
  const [loadingGoal, setLoadingGoal] = useState(true);
  const [calorieAuto, setCalorieAuto] = useState(true);
  const [hasAnthro, setHasAnthro] = useState(false);
  const [nutritionGoal, setNutritionGoal] = useState<'fat_loss' | 'muscle_gain'>('fat_loss');
  const [savingNutritionGoal, setSavingNutritionGoal] = useState(false);
  const [editName, setEditName] = useState(client.full_name || '');
  const [editPhone, setEditPhone] = useState(client.phone || '');
  const realClientEmail = (client.email || '').endsWith('@phone.fitness.local') ? '' : (client.email || '');
  const [editEmail, setEditEmail] = useState(realClientEmail);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setEditName(client.full_name || '');
    setEditPhone(client.phone || '');
    setEditEmail(realClientEmail);
  }, [client.user_id, client.full_name, client.phone, client.email]);

  const profileDirty =
    editName.trim() !== (client.full_name || '') ||
    editPhone.trim() !== (client.phone || '') ||
    editEmail.trim().toLowerCase() !== realClientEmail.toLowerCase();

  const saveProfile = async () => {
    if (!editName.trim()) {
      toast({ title: lang === 'en' ? 'Name is required' : 'Укажите имя', variant: 'destructive' });
      return;
    }
    const newEmail = editEmail.trim().toLowerCase();
    const emailChanged = newEmail !== realClientEmail.toLowerCase();
    if (emailChanged && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      toast({ title: lang === 'en' ? 'Enter a valid email' : 'Введите корректный email', variant: 'destructive' });
      return;
    }
    setSavingProfile(true);
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: editName.trim(), phone: editPhone.trim() } as any)
      .eq('user_id', client.user_id);
    if (!error && emailChanged) {
      const { data, error: fnErr } = await supabase.functions.invoke('set-client-email', {
        body: { client_user_id: client.user_id, email: newEmail },
      });
      let code = data?.error || '';
      if (fnErr) {
        try { const b = await (fnErr as any).context?.json?.(); code = b?.error || code; } catch {}
        if (!code) code = 'error';
      }
      if (code) {
        setSavingProfile(false);
        toast({
          title: lang === 'en' ? 'Email not saved' : 'Email не сохранён',
          description: code === 'email_taken'
            ? (lang === 'en' ? 'This email already belongs to another account' : 'Этот email уже используется в другом аккаунте')
            : (lang === 'en' ? 'Please try again' : 'Попробуйте ещё раз'),
          variant: 'destructive',
        });
        onSessionChange();
        return;
      }
    }
    setSavingProfile(false);
    if (error) {
      toast({ title: lang === 'en' ? 'Save failed' : 'Не удалось сохранить', description: error.message, variant: 'destructive' });
      return;
    }
    onSessionChange();
    toast({ title: lang === 'en' ? 'Profile saved' : 'Анкета сохранена' });
  };


  const loadCalorieGoal = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('daily_calorie_goal, nutrition_goal, calorie_goal_auto, height_cm, birth_date, weight_kg')
      .eq('user_id', client.user_id)
      .maybeSingle();
    const d = data as any;
    const goal = d?.daily_calorie_goal || null;
    setCalorieGoal(goal);
    setCalorieGoalInput(goal ? String(goal) : '');
    setNutritionGoal(d?.nutrition_goal === 'muscle_gain' ? 'muscle_gain' : 'fat_loss');
    setCalorieAuto(d?.calorie_goal_auto !== false);
    setHasAnthro(Boolean(d?.height_cm && d?.birth_date && d?.weight_kg));
    setLoadingGoal(false);
  };

  useEffect(() => {
    setLoadingGoal(true);
    loadCalorieGoal();
  }, [client.user_id]);

  const saveCalorieGoal = async () => {
    const val = parseInt(calorieGoalInput.trim()) || null;
    await supabase
      .from('profiles')
      .update({ daily_calorie_goal: val, calorie_goal_auto: false } as any)
      .eq('user_id', client.user_id);
    setCalorieGoal(val);
    setCalorieAuto(false);
    toast({ title: lang === 'en' ? 'Manual goal saved' : 'Цель сохранена вручную' });
  };

  const enableAutoGoal = async () => {
    const { error } = await supabase
      .from('profiles')
      .update({ calorie_goal_auto: true } as any)
      .eq('user_id', client.user_id);
    if (error) {
      toast({ title: lang === 'en' ? 'Failed' : 'Не удалось', description: error.message, variant: 'destructive' });
      return;
    }
    await loadCalorieGoal();
    toast({
      title: lang === 'en' ? 'Auto calculation on' : 'Авторасчёт включён',
      description: lang === 'en'
        ? 'Goal recalculates from height, weight, age and plan'
        : 'Норма пересчитывается по росту, весу, возрасту и цели',
    });
  };

  const saveNutritionGoal = async (next: 'fat_loss' | 'muscle_gain') => {
    if (next === nutritionGoal || savingNutritionGoal) return;
    setSavingNutritionGoal(true);
    const prev = nutritionGoal;
    setNutritionGoal(next);
    const { data, error } = await supabase
      .from('profiles')
      .update({ nutrition_goal: next } as any)
      .eq('user_id', client.user_id)
      .select('user_id, nutrition_goal');
    setSavingNutritionGoal(false);
    console.log('[nutrition_goal] save result:', { next, data, error });

    if (error || !data || data.length === 0) {
      setNutritionGoal(prev);
      toast({
        title: lang === 'en' ? 'Failed to save plan' : 'Не удалось сохранить план',
        description: error?.message || (lang === 'en' ? 'No rows updated (permission issue)' : 'Изменение не применилось (нет прав)'),
        variant: 'destructive',
      });
      return;
    }
    await loadCalorieGoal();
    toast({
      title: lang === 'en'
        ? (next === 'muscle_gain' ? 'Plan: Muscle gain' : 'Plan: Fat loss')
        : (next === 'muscle_gain' ? 'План: Набор мышц' : 'План: Снижение веса'),
    });
    onSessionChange?.();
  };

  const handleCreatePackage = () => {
    const price = newPkgPrice.trim() ? Number(newPkgPrice.trim()) : null;
    if (price !== null && (isNaN(price) || price < 0)) {
      toast({ title: lang === 'en' ? 'Invalid price' : 'Неверная сумма', variant: 'destructive' });
      return;
    }
    const parsed = newPkgUnlimited ? 0 : parseInt(newPkgName.trim(), 10);
    if (!newPkgUnlimited && (!parsed || parsed <= 0)) {
      toast({ title: lang === 'en' ? 'Enter a number' : 'Введите число', variant: 'destructive' });
      return;
    }
    onCreatePackage(client.user_id, parsed, price);
    setNewPkgName('');
    setNewPkgPrice('');
  };

  const [creatingLink, setCreatingLink] = useState(false);
  const handleLoginLink = async () => {
    setCreatingLink(true);
    try {
      const { data, error } = await supabase.functions.invoke('reset-password', {
        body: { action: 'trainer_login_link', client_user_id: client.user_id, redirect_origin: window.location.origin },
      });
      if (error || !data?.link) throw new Error(data?.error || (error as any)?.message || 'error');
      const text = (lang === 'en'
        ? 'Your one-time sign-in link to Limassol Fitness (valid 1 hour): '
        : 'Ваша одноразовая ссылка для входа в Limassol Fitness (действует 1 час): ') + data.link;
      try { await navigator.clipboard.writeText(data.link); } catch {}
      const phone = (client.phone || '').replace(/\D/g, '');
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank');
      toast({ title: lang === 'en' ? 'Link copied — send it to the client' : 'Ссылка скопирована — отправьте клиенту' });
    } catch (e: any) {
      toast({ title: lang === 'en' ? 'Error' : 'Ошибка', description: e?.message, variant: 'destructive' });
    }
    setCreatingLink(false);
  };

  const handleResetPassword = async () => {
    if (resetPw.length < 8) {
      toast({ title: lang === 'en' ? 'Min 8 characters' : 'Минимум 8 символов', variant: 'destructive' });
      return;
    }
    setResettingPw(true);
    try {
      const { data, error } = await supabase.functions.invoke('reset-password', {
        body: { action: 'trainer_reset', client_user_id: client.user_id, new_password: resetPw },
      });
      // Extract real body from FunctionsHttpError (else message is just "non-2xx status code")
      let errCode = '';
      let errMsg = '';
      if (error) {
        try {
          const ctx: any = (error as any).context;
          const parsed = ctx && typeof ctx.json === 'function' ? await ctx.json() : null;
          errCode = parsed?.error || '';
          errMsg = parsed?.message || '';
        } catch {}
        if (!errCode) errCode = (error as any).message || '';
      }
      if (data?.error) errCode = data.error;
      if (errCode) throw new Error(errMsg || errCode);
      toast({ title: lang === 'en' ? 'Password updated' : 'Пароль обновлён' });
      setResetPw('');
      setShowResetPw(false);
    } catch (e: any) {
      const raw = ((e?.message || '') + ' ' + (e?.code || '')).toLowerCase();
      const isPwned = raw.includes('pwned') || raw.includes('compromised') || raw.includes('breach');
      const isWeak = raw.includes('weak') || raw.includes('short') || raw.includes('length');
      const friendly = isPwned
        ? (lang === 'en'
            ? 'This password was found in a public breach. Try a unique one (e.g. add numbers/symbols).'
            : 'Этот пароль найден в утечках. Придумайте уникальный — добавьте цифры и символы.')
        : isWeak
        ? (lang === 'en' ? 'Password is too weak. Use 8+ chars with letters, digits and a symbol.' : 'Пароль слишком слабый. Минимум 8 символов: буквы, цифры и символ.')
        : e?.message || (lang === 'en' ? 'Unknown error' : 'Неизвестная ошибка');
      toast({ title: lang === 'en' ? 'Error' : 'Ошибка', description: friendly, variant: 'destructive' });
    }
    setResettingPw(false);
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'info': {
        const fieldId = (name: string) => `client-${client.user_id}-${name}`;
        const dateLocale = lang === 'en' ? 'en-GB' : 'ru-RU';
        const canArchive = !client.archived_at && !!onArchiveClient;
        const showDanger = canArchive || !!onDeleteClient || !!client.archived_at;
        return (
          <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-10">
            {/* Contacts — property inspector: label left, editable value right */}
            <section aria-label={lang === 'en' ? 'Contacts' : 'Контакты'}>
              <div className="divide-y divide-border border-b border-border">
                <div className={propRow}>
                  <Label htmlFor={fieldId('name')} className={propLabel}>{lang === 'en' ? 'Name' : 'Имя'}</Label>
                  <Input id={fieldId('name')} autoComplete="off" value={editName} onChange={(e) => setEditName(e.target.value)} className={propInput} />
                </div>
                <div className={propRow}>
                  <Label htmlFor={fieldId('phone')} className={propLabel}>{lang === 'en' ? 'Phone' : 'Телефон'}</Label>
                  <Input id={fieldId('phone')} type="tel" inputMode="tel" autoComplete="off" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className={`${propInput} tabular-nums`} />
                </div>
                <div className={propRow}>
                  <Label htmlFor={fieldId('email')} className={propLabel}>Email</Label>
                  <Input id={fieldId('email')} type="email" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false}
                    aria-describedby={fieldId('email-hint')} title={editEmail}
                    placeholder={lang === 'en' ? 'for notifications and sign-in' : 'для уведомлений и входа'}
                    value={editEmail} onChange={(e) => setEditEmail(e.target.value)}
                    className={`${propInput} text-ellipsis max-md:[&:not(:focus)]:text-[13px]`} />
                  <span id={fieldId('email-hint')} className="sr-only">
                    {lang === 'en' ? 'For notifications and password recovery' : 'Для уведомлений и восстановления пароля'}
                  </span>
                </div>
              </div>
              <div className="flex h-12 items-center justify-between gap-3">
                <p role="status" className={`flex min-w-0 items-center gap-2 text-xs ${profileDirty ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                  <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${profileDirty ? 'bg-warning' : 'bg-border'}`} />
                  <span className="truncate">
                    {profileDirty
                      ? (lang === 'en' ? 'Unsaved changes' : 'Не сохранено')
                      : (lang === 'en' ? 'Saved' : 'Сохранено')}
                  </span>
                </p>
                <Button size="sm" onClick={saveProfile} disabled={!profileDirty || savingProfile} className="h-10 min-w-28 px-4 text-[13px] lg:h-9">
                  {savingProfile && <Loader2 className="animate-spin" />}
                  {lang === 'en' ? 'Save' : 'Сохранить'}
                </Button>
              </div>
            </section>

            {/* Secondary: collapsed by default, warnings stay visible once opened */}
            <div className="divide-y divide-border border-t border-border lg:border-t-0">
              <section>
                <button type="button" onClick={() => setAccessOpen(v => !v)} aria-expanded={accessOpen} aria-controls={fieldId('access')} className={disclosure}>
                  {lang === 'en' ? 'Sign-in' : 'Вход в аккаунт'}
                  <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${accessOpen ? 'rotate-180' : ''}`} />
                </button>
                {accessOpen && (
                  <div id={fieldId('access')} className="pb-3">
                    {!showResetPw ? (
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={handleLoginLink} disabled={creatingLink} className={quietBtn}>
                          {creatingLink && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          {lang === 'en' ? 'Send sign-in link' : 'Ссылка для входа'}
                        </button>
                        <button type="button" onClick={() => setShowResetPw(true)} className={quietBtn}>
                          {lang === 'en' ? 'Reset password' : 'Сбросить пароль'}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className={`${propRow} border-b border-border`}>
                          <Label htmlFor={fieldId('password')} className={propLabel}>{lang === 'en' ? 'Password' : 'Пароль'}</Label>
                          <Input id={fieldId('password')} type="text" autoComplete="off" autoCapitalize="none" spellCheck={false}
                            aria-describedby={fieldId('password-hint')}
                            placeholder={lang === 'en' ? 'new, at least 8 characters' : 'новый, минимум 8 символов'}
                            value={resetPw} onChange={(e) => setResetPw(e.target.value)} className={propInput} />
                          <span id={fieldId('password-hint')} className="sr-only">{lang === 'en' ? 'At least 8 characters' : 'Минимум 8 символов'}</span>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={handleResetPassword} disabled={resettingPw} className="h-11 px-4 text-[13px] lg:h-9">
                            {resettingPw ? <Loader2 className="animate-spin" /> : (lang === 'en' ? 'Set password' : 'Установить')}
                          </Button>
                          <button type="button" onClick={() => { setShowResetPw(false); setResetPw(''); }} className={quietBtn}>
                            {lang === 'en' ? 'Cancel' : 'Отмена'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {showDanger && (
                <section>
                  <button type="button" onClick={() => setDangerOpen(v => !v)} aria-expanded={dangerOpen} aria-controls={fieldId('danger')} className={disclosure}>
                    <span className="min-w-0 truncate">
                      {lang === 'en' ? 'Archive and deletion' : 'Архив и удаление'}
                      {client.archived_at && (
                        <span className="ml-2 font-normal tabular-nums text-muted-foreground">
                          {lang === 'en' ? 'archived since' : 'в архиве с'} {new Date(client.archived_at).toLocaleDateString(dateLocale)}
                        </span>
                      )}
                    </span>
                    <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${dangerOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {dangerOpen && (
                    <div id={fieldId('danger')} className="divide-y divide-border/70 pb-1">
                      {client.archived_at && (
                        <div className={dangerRow}>
                          <p className="text-xs tabular-nums text-muted-foreground">
                            {lang === 'en' ? 'In archive since' : 'В архиве с'} {new Date(client.archived_at).toLocaleDateString(dateLocale)}
                            {client.reactivation_sent_at && (
                              <span className="block font-semibold text-foreground">
                                {lang === 'en' ? 'Offer sent' : 'Предложение отправлено'} {new Date(client.reactivation_sent_at).toLocaleDateString(dateLocale)}
                              </span>
                            )}
                          </p>
                          {onUnarchiveClient && (
                            <button type="button" onClick={onUnarchiveClient} className={`${quietBtn} w-full sm:w-auto`}>
                              <ArchiveRestore className="h-3.5 w-3.5" />
                              {lang === 'en' ? 'Restore to active' : 'Вернуть в активные'}
                            </button>
                          )}
                        </div>
                      )}
                      {canArchive && (
                        <div className={dangerRow}>
                          <p className="text-xs text-muted-foreground">
                            {lang === 'en' ? 'Hidden from the active list, all data is kept. Can be restored.' : 'Скроется из активных, данные сохранятся. Можно вернуть.'}
                          </p>
                          <ArchiveClientButton onArchive={onArchiveClient!} lang={lang} />
                        </div>
                      )}
                      {onDeleteClient && (
                        <div className={dangerRow}>
                          <p className="text-xs font-medium text-destructive">
                            {lang === 'en' ? 'Removes the account and its data. This cannot be undone.' : 'Удаляет аккаунт и его данные. Отменить нельзя.'}
                          </p>
                          <DeleteClientButton onDeleteClient={onDeleteClient} lang={lang} />
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}
            </div>
          </div>
        );
      }

      case 'overview': {
        const sortedPkgs = [...clientPkgs].sort(
          (a: any, b: any) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
        );
        const latestPkg = sortedPkgs[0];
        const debt = latestPkg ? Math.max(0, latestPkg.used_sessions - latestPkg.total_sessions) : 0;
        const activePkg = sortedPkgs.find(p => p.is_active) || sortedPkgs[0];
        const contactLine = [client.phone, realClientEmail].filter(Boolean).join(' · ');
        return (
          <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-10">
            {/* View: one package summary, no nested panels */}
            <div className="space-y-2.5">
              <UnlimitedMembershipPanel
                userId={client.user_id}
                memberships={memberships}
                lang={lang}
                onChange={onSessionChange}
              />
              {activePkg ? (
                <div data-testid="package-summary">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-heading leading-none tabular-nums">
                      <span className="text-[28px] font-extrabold tracking-tight">{activePkg.total_sessions - activePkg.used_sessions}</span>
                      <span className="text-sm font-semibold text-muted-foreground"> / {activePkg.total_sessions} {lang === 'en' ? 'left' : 'осталось'}</span>
                    </p>
                    <p className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {lang === 'en' ? 'used' : 'использовано'} <span className="font-semibold text-foreground">{activePkg.used_sessions}</span>
                    </p>
                  </div>
                  <div className="mt-2 h-0.5 bg-border" aria-hidden>
                    <div className="h-full bg-foreground transition-all"
                      style={{ width: `${Math.max(0, Math.min(100, ((activePkg.total_sessions - activePkg.used_sessions) / activePkg.total_sessions) * 100))}%` }} />
                  </div>
                  <p className="mt-1.5 truncate text-xs tabular-nums text-muted-foreground">
                    {activePkg.package_name}{activePkg.price_paid != null ? ` · €${activePkg.price_paid}` : ''}
                  </p>
                </div>
              ) : (
                <p className="text-[13px] text-muted-foreground">
                  {lang === 'en' ? 'No active package' : 'Активного пакета нет'}
                </p>
              )}
              {debt > 0 && (
                <p className="text-xs font-semibold tabular-nums text-destructive">
                  −{debt} {lang === 'en' ? `session${debt > 1 ? 's' : ''}` : 'занятий'}
                  <span className="font-normal"> {lang === 'en' ? '· auto-deducts on next pkg' : '· спишется при новом'}</span>
                </p>
              )}
              {contactLine && (
                <p className="truncate text-xs tabular-nums text-muted-foreground" title={contactLine}>{contactLine}</p>
              )}
            </div>

            {/* Tools */}
            <div className="mt-3 space-y-2 border-t border-border pt-3 lg:mt-0 lg:border-t-0 lg:pt-0">
              {activePkg && (
                <div className="flex items-start gap-2">
                  <button onClick={() => onAddSession(activePkg.id, 1)}
                    aria-label={lang === 'en' ? 'Return one session' : 'Вернуть одно занятие'}
                    title={lang === 'en' ? 'Return one session' : 'Вернуть одно занятие'}
                    className={`${quietBtn} w-12 px-0`}>
                    <Plus className="h-4 w-4" />
                  </button>
                  <button onClick={() => onAddSession(activePkg.id, -1)}
                    aria-label={lang === 'en' ? 'Deduct one session' : 'Списать одно занятие'}
                    title={lang === 'en' ? 'Deduct one session' : 'Списать одно занятие'}
                    className={`${quietBtn} w-12 px-0`}>
                    <Minus className="h-4 w-4" />
                  </button>
                  <ConfirmSendButton
                    onSend={onSendRemaining}
                    lang={lang}
                    label={lang === 'en' ? 'Send' : 'Отчёт'}
                    confirmLabel={lang === 'en' ? 'Send "remaining sessions"?' : 'Отправить «остаток занятий»?'}
                    className={quietBtn}
                  />
                  <button
                    onClick={() => onDeletePackage(activePkg.id)}
                    className="ml-auto flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-destructive lg:h-9 lg:w-9"
                    aria-label={lang === 'en' ? 'Delete package' : 'Удалить пакет'}
                    title={lang === 'en' ? 'Delete package' : 'Удалить пакет'}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <label htmlFor={`new-pkg-sessions-${client.user_id}`} className={`${inlineField} ${newPkgUnlimited ? 'opacity-50' : ''}`}>
                  <span className="shrink-0 text-xs text-muted-foreground">{lang === 'en' ? 'Sessions' : 'Занятий'}</span>
                  <input id={`new-pkg-sessions-${client.user_id}`} type="number" inputMode="numeric" min={1}
                    disabled={newPkgUnlimited}
                    value={newPkgName} onChange={e => setNewPkgName(e.target.value)} className={inlineInput} />
                </label>
                <label htmlFor={`new-pkg-price-${client.user_id}`} className={inlineField}>
                  <span className="shrink-0 text-xs text-muted-foreground">{lang === 'en' ? 'Paid €' : 'Сумма €'}</span>
                  <input id={`new-pkg-price-${client.user_id}`} type="number" inputMode="numeric" min={0} step={1}
                    value={newPkgPrice} onChange={e => setNewPkgPrice(e.target.value)} className={inlineInput} />
                </label>
                <Button size="sm" onClick={handleCreatePackage} disabled={!newPkgUnlimited && !newPkgName.trim()} className="h-11 shrink-0 px-4 text-[13px] lg:h-9">
                  {lang === 'en' ? 'New' : 'Новый'}
                </Button>
              </div>
              {newPkgUnlimited && (
                <p className="text-xs text-muted-foreground" role="status">
                  {lang === 'en' ? 'Unlimited · 30 days from assignment. No session count needed.' : 'Безлимит · 30 дней с назначения. Количество занятий не нужно.'}
                </p>
              )}
              <div className="border-t border-border">
                <button onClick={() => setQuickBodyOpen(v => !v)} aria-expanded={quickBodyOpen} className={disclosure}>
                  {lang === 'en' ? 'Log measurements' : 'Записать замеры'}
                  <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${quickBodyOpen ? 'rotate-180' : ''}`} />
                </button>
                {quickBodyOpen && (
                  <BodyMeasurementsInput
                    userId={client.user_id}
                    lang={lang}
                    onSaved={() => { setMeasurementKey(k => k + 1); loadCalorieGoal(); }}
                  />
                )}
              </div>
            </div>
          </div>
        );
      }


      case 'schedule':
        return <ClientSchedule userId={client.user_id} clientName={client.full_name} clientEmail={client.email} lang={lang} onSessionChange={onSessionChange} />;

      case 'body':
        return (
          <div className="space-y-3">
            <BodyMeasurementsView key={measurementKey} userId={client.user_id} lang={lang} editable />
            <BodyMeasurementsInput userId={client.user_id} lang={lang} onSaved={() => { setMeasurementKey(k => k + 1); loadCalorieGoal(); }} />
          </div>
        );

      case 'ledger':
        return <SessionLedgerHistory userId={client.user_id} lang={lang === 'en' ? 'en' : 'ru'} />;

      case 'tests':
        return <ClientTestHistory userId={client.user_id} lang={lang} trainerView />;



      case 'nutrition':
        return (
          <div className="space-y-3">
            {/* NUTRITION TARGETS — compact */}
            <div className="space-y-2">
              <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">
                {lang === 'en' ? 'Nutrition goals' : 'Цели по питанию'}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  { key: 'fat_loss' as const, ru: 'Снижение', en: 'Fat loss', emoji: '🔥' },
                  { key: 'muscle_gain' as const, ru: 'Набор', en: 'Muscle', emoji: '💪' },
                ]).map(opt => {
                  const active = nutritionGoal === opt.key;
                  return (
                    <button key={opt.key} onClick={() => saveNutritionGoal(opt.key)} disabled={savingNutritionGoal}
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition-all border ${
                        active ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background text-muted-foreground border-border/50 hover:border-primary/50'
                      } ${savingNutritionGoal ? 'opacity-60' : ''}`}>
                      <span className="mr-1">{opt.emoji}</span>{lang === 'en' ? opt.en : opt.ru}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-1.5 items-center">
                <input type="number" min={0} placeholder={lang === 'en' ? 'kcal / day' : 'ккал / день'}
                  value={calorieGoalInput} onChange={e => setCalorieGoalInput(e.target.value)}
                  className="flex-1 bg-background border border-input rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-foreground" />
                <button onClick={saveCalorieGoal}
                  className="text-xs font-bold text-primary hover:text-primary/80 px-2">
                  {lang === 'en' ? 'Save' : 'ОК'}
                </button>
              </div>

              {!loadingGoal && (
                <div className={`rounded-lg px-2.5 py-1.5 text-[10px] leading-snug border ${
                  calorieAuto
                    ? 'border-primary/30 bg-primary/10 text-primary'
                    : 'border-border/50 bg-secondary/40 text-muted-foreground'
                }`}>
                  {calorieAuto ? (
                    hasAnthro
                      ? (lang === 'en'
                          ? `Auto: calculated from height, weight, age and plan${calorieGoal ? ` — ${calorieGoal} kcal/day` : ''}. Recalculates on every new weight entry.`
                          : `Авто: считается по росту, весу, возрасту и цели${calorieGoal ? ` — ${calorieGoal} ккал/день` : ''}. Пересчёт при каждом новом замере веса.`)
                      : (lang === 'en'
                          ? 'Auto is on, but height / date of birth / weight are missing — add them in the Body tab or set the goal manually.'
                          : 'Авторасчёт включён, но нет роста / даты рождения / веса — добавьте их во вкладке «Замеры» или задайте норму вручную.')
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span>{lang === 'en' ? 'Manual goal (auto calculation off)' : 'Задано вручную (авторасчёт выключен)'}</span>
                      <button onClick={enableAutoGoal} className="font-bold text-primary whitespace-nowrap">
                        {lang === 'en' ? 'Enable auto' : 'Включить авто'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {calorieGoal != null && (
              <p className="text-[10px] text-muted-foreground px-1">
                {lang === 'en' ? `Target: ${calorieGoal} kcal/day · ${nutritionGoal === 'muscle_gain' ? 'Muscle gain' : 'Fat loss'}` : `Цель: ${calorieGoal} ккал/день · ${nutritionGoal === 'muscle_gain' ? 'набор мышц' : 'снижение веса'}`}
              </p>
            )}
            <TrainerClientAchievements userId={client.user_id} lang={lang} />
            <NutritionDiary userId={client.user_id} lang={lang} isTrainer={true} calorieGoal={calorieGoal} />
          </div>
        );

      default:
        return null;
    }
  };

  const tabLabel = (tab: { labelEn: string; labelRu: string }) => (lang === 'en' ? tab.labelEn : tab.labelRu);
  const pick = (id: TabId) => { setActiveTab(id); setMoreOpen(false); };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="border-t border-border"
    >
      {/* One text navigation line: four sections always visible, the rest under "More" on narrow screens and inline on wide ones */}
      <div ref={tabsRef} className="scroll-mt-6 border-b border-border px-1.5 lg:px-2.5">
        <div role="group" aria-label={lang === 'en' ? 'Client sections' : 'Разделы клиента'} className="flex items-center justify-between lg:justify-start lg:gap-x-2">
          {primaryTabs.map(tab => (
            <button type="button" key={tab.id} aria-current={activeTab === tab.id ? 'page' : undefined}
              onClick={() => pick(tab.id)} className={`inline-flex ${navItem(activeTab === tab.id)}`}>
              {tabLabel(tab)}
            </button>
          ))}
          {moreTabs.map(tab => (
            <button type="button" key={tab.id} aria-current={activeTab === tab.id ? 'page' : undefined}
              onClick={() => pick(tab.id)} className={`hidden lg:inline-flex ${navItem(activeTab === tab.id)}`}>
              {tabLabel(tab)}
            </button>
          ))}
          <button type="button"
            onClick={() => setMoreOpen(open => !open)}
            aria-expanded={moreOpen}
            aria-controls={`client-more-${client.user_id}`}
            className={`inline-flex gap-0.5 lg:hidden ${navItem(moreTabs.some(t => t.id === activeTab))}`}
          >
            {lang === 'en' ? 'More' : 'Ещё'}
            <ChevronDown className={`h-3 w-3 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>
        {moreOpen && (
          <div id={`client-more-${client.user_id}`} className="flex items-center gap-x-2 border-t border-border lg:hidden">
            {moreTabs.map(tab => (
              <button type="button" key={tab.id} aria-current={activeTab === tab.id ? 'page' : undefined}
                onClick={() => pick(tab.id)} className={`inline-flex ${navItem(activeTab === tab.id)}`}>
                {tabLabel(tab)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab content */}
      <div className="px-3 py-3 lg:px-4 lg:py-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
          >
            {renderTabContent()}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
};


const ConfirmSendButton = ({
  onSend,
  lang,
  label,
  confirmLabel,
  className,
}: {
  onSend: () => void | Promise<void>;
  lang: string;
  label: string;
  confirmLabel: string;
  className: string;
}) => {
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);

  if (confirming) {
    return (
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-xs text-muted-foreground font-semibold">{confirmLabel}</p>
        <div className="flex gap-1.5">
          <button
            disabled={sending}
            onClick={async () => {
              setSending(true);
              try {
                await onSend();
              } finally {
                setSending(false);
                setConfirming(false);
              }
            }}
            className="h-11 flex-1 bg-primary text-primary-foreground text-[13px] font-semibold disabled:opacity-50 lg:h-9"
          >
            {sending ? (lang === 'en' ? 'Sending…' : 'Отправка…') : lang === 'en' ? 'Send' : 'Отправить'}
          </button>
          <button
            disabled={sending}
            onClick={() => setConfirming(false)}
            className="h-11 flex-1 border border-border text-foreground text-[13px] font-semibold disabled:opacity-50 lg:h-9"
          >
            {lang === 'en' ? 'Cancel' : 'Отмена'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button onClick={() => setConfirming(true)} className={className}>
      {label}
    </button>
  );
};

const DeleteClientButton = ({ onDeleteClient, lang }: { onDeleteClient: () => void; lang: string }) => {

  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="w-full space-y-2 sm:w-72">
        <p className="text-[13px] text-destructive font-semibold">
          {lang === 'en' ? 'Are you sure?' : 'Вы уверены?'}
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => { setConfirming(false); onDeleteClient(); }}
            className="h-11 flex-1 bg-destructive text-destructive-foreground text-[13px] font-semibold hover:bg-destructive/90 transition-colors lg:h-9"
          >
            {lang === 'en' ? 'Yes, delete' : 'Да, удалить'}
          </button>
          <button
            onClick={() => setConfirming(false)}
            className="h-11 flex-1 border border-border text-foreground text-[13px] font-semibold hover:border-foreground transition-colors lg:h-9"
          >
            {lang === 'en' ? 'Cancel' : 'Отмена'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={() => setConfirming(true)}
      className="flex h-11 w-full shrink-0 items-center justify-center border border-destructive px-3 text-[13px] font-semibold text-destructive hover:bg-destructive hover:text-destructive-foreground transition-colors sm:w-auto lg:h-9"
    >
      {lang === 'en' ? 'Delete client' : 'Удалить клиента'}
    </button>
  );
};

const ArchiveClientButton = ({ onArchive, lang }: { onArchive: () => void; lang: string }) => {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="w-full space-y-2 sm:w-72">
        <p className="text-[13px] text-foreground font-semibold">
          {lang === 'en' ? 'Move to archive?' : 'В архив?'}
        </p>
        <p className="text-xs text-muted-foreground">
          {lang === 'en'
            ? 'Client will be hidden from active list but data is kept.'
            : 'Клиент скроется из активных, данные сохранятся.'}
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => { setConfirming(false); onArchive(); }}
            className="h-11 flex-1 bg-primary text-primary-foreground text-[13px] font-semibold hover:bg-primary/90 transition-colors lg:h-9"
          >
            {lang === 'en' ? 'Yes, archive' : 'Да, в архив'}
          </button>
          <button
            onClick={() => setConfirming(false)}
            className="h-11 flex-1 border border-border text-foreground text-[13px] font-semibold hover:border-foreground transition-colors lg:h-9"
          >
            {lang === 'en' ? 'Cancel' : 'Отмена'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={() => setConfirming(true)}
      className="flex h-11 w-full shrink-0 items-center justify-center border border-border px-3 text-[13px] font-semibold text-foreground hover:border-foreground transition-colors sm:w-auto lg:h-9"
    >
      {lang === 'en' ? 'Move to archive' : 'В архив'}
    </button>
  );
};

export default ClientDetailAccordion;
