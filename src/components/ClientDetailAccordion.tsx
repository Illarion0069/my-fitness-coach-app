import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Package, CalendarDays, Ruler, Activity, ClipboardCheck, Send, Plus, Minus, Trash2, Save, KeyRound, Loader2, UtensilsCrossed, Phone, Mail, User, Archive, ArchiveRestore, Sparkles, MoreHorizontal, ChevronDown, LogIn, AlertTriangle } from 'lucide-react';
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

// Primary tabs — always visible, daily-use for trainer
const primaryTabs: { id: TabId; icon: React.ReactNode; labelEn: string; labelRu: string }[] = [
  { id: 'overview', icon: <Package />, labelEn: 'Overview', labelRu: 'Главное' },
  { id: 'info', icon: <User />, labelEn: 'Profile', labelRu: 'Анкета' },
  { id: 'nutrition', icon: <UtensilsCrossed />, labelEn: 'Food', labelRu: 'Питание' },
  { id: 'body', icon: <Ruler />, labelEn: 'Body', labelRu: 'Замеры' },
];

// Secondary — under "More" on narrow screens, inline on wide ones
const moreTabs: { id: TabId; icon: React.ReactNode; labelEn: string; labelRu: string }[] = [
  { id: 'schedule', icon: <CalendarDays />, labelEn: 'Schedule', labelRu: 'Расписание' },
  { id: 'ledger', icon: <Activity />, labelEn: 'Session history', labelRu: 'История списаний' },
  { id: 'tests', icon: <ClipboardCheck />, labelEn: 'Tests', labelRu: 'Тесты' },
];

const sectionTitle = 'text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground';
const tabTone = (active: boolean) => active
  ? 'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground'
  : 'text-muted-foreground hover:bg-secondary hover:text-foreground';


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
        return (
          <div className="space-y-7">
            {/* Contacts */}
            <section aria-labelledby={fieldId('contacts')} className="space-y-4">
              <div className="space-y-1">
                <h3 id={fieldId('contacts')} className={sectionTitle}>{lang === 'en' ? 'Contacts' : 'Контакты'}</h3>
                <p className="text-xs text-muted-foreground">
                  {lang === 'en' ? 'The name is shown in the calendar and in emails to the client.' : 'Имя показывается в календаре и в письмах клиенту.'}
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <div className="space-y-1.5 md:col-span-2 xl:col-span-1">
                  <Label htmlFor={fieldId('name')}>{lang === 'en' ? 'Full name' : 'Имя и фамилия'}</Label>
                  <Input id={fieldId('name')} autoComplete="off" value={editName} onChange={(e) => setEditName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={fieldId('phone')}>{lang === 'en' ? 'Phone' : 'Телефон'}</Label>
                  <Input id={fieldId('phone')} type="tel" inputMode="tel" autoComplete="off" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={fieldId('email')}>Email</Label>
                  <Input id={fieldId('email')} type="email" inputMode="email" autoComplete="off" aria-describedby={fieldId('email-hint')}
                    value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
                  <p id={fieldId('email-hint')} className="text-xs text-muted-foreground">
                    {lang === 'en' ? 'For notifications and password recovery' : 'Для уведомлений и восстановления пароля'}
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p role="status" className={`flex items-center gap-2 text-xs ${profileDirty ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                  <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${profileDirty ? 'bg-warning' : 'bg-border'}`} />
                  {profileDirty
                    ? (lang === 'en' ? 'Unsaved changes' : 'Есть несохранённые изменения')
                    : (lang === 'en' ? 'No changes to save' : 'Изменений нет')}
                </p>
                <Button onClick={saveProfile} disabled={!profileDirty || savingProfile} className="w-full sm:w-auto sm:min-w-44">
                  {savingProfile ? <Loader2 className="animate-spin" /> : <Save />}
                  {lang === 'en' ? 'Save profile' : 'Сохранить анкету'}
                </Button>
              </div>
            </section>

            {/* Sign-in help */}
            <section aria-labelledby={fieldId('access')} className="space-y-3 border-t border-border pt-5">
              <div className="space-y-1">
                <h3 id={fieldId('access')} className={sectionTitle}>{lang === 'en' ? 'Sign-in' : 'Вход в аккаунт'}</h3>
                <p className="text-xs text-muted-foreground">
                  {lang === 'en' ? 'Help the client get back in: a one-time link or a new password.' : 'Помогите клиенту войти: одноразовая ссылка или новый пароль.'}
                </p>
              </div>
              {!showResetPw ? (
                <div className="grid gap-2 sm:grid-cols-2 xl:max-w-xl">
                  <Button variant="outline" onClick={handleLoginLink} disabled={creatingLink}>
                    {creatingLink ? <Loader2 className="animate-spin" /> : <LogIn />}
                    {lang === 'en' ? 'Send sign-in link' : 'Ссылка для входа'}
                  </Button>
                  <Button variant="outline" onClick={() => setShowResetPw(true)}>
                    <KeyRound />
                    {lang === 'en' ? 'Reset password' : 'Сбросить пароль'}
                  </Button>
                </div>
              ) : (
                <div className="space-y-1.5 xl:max-w-xl">
                  <Label htmlFor={fieldId('password')}>{lang === 'en' ? 'New password' : 'Новый пароль'}</Label>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input id={fieldId('password')} type="text" autoComplete="off" aria-describedby={fieldId('password-hint')}
                      value={resetPw} onChange={(e) => setResetPw(e.target.value)} className="sm:flex-1" />
                    <div className="grid grid-cols-2 gap-2 sm:flex">
                      <Button onClick={handleResetPassword} disabled={resettingPw}>
                        {resettingPw ? <Loader2 className="animate-spin" /> : (lang === 'en' ? 'Set password' : 'Установить')}
                      </Button>
                      <Button variant="ghost" onClick={() => { setShowResetPw(false); setResetPw(''); }}>
                        {lang === 'en' ? 'Cancel' : 'Отмена'}
                      </Button>
                    </div>
                  </div>
                  <p id={fieldId('password-hint')} className="text-xs text-muted-foreground">
                    {lang === 'en' ? 'At least 8 characters' : 'Минимум 8 символов'}
                  </p>
                </div>
              )}
            </section>

            {/* Notifications live in the "Overview" tab to avoid accidental sends */}

            {/* Archive status (when archived) */}
            {client.archived_at && (
              <section aria-labelledby={fieldId('status')} className="space-y-3 border-t border-border pt-5">
                <h3 id={fieldId('status')} className={`${sectionTitle} flex items-center gap-1.5`}>
                  <Archive className="h-3.5 w-3.5" />
                  {lang === 'en' ? 'In archive' : 'В архиве'}
                </h3>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1 text-sm">
                    <p className="tabular-nums">
                      {lang === 'en' ? 'Since' : 'С'} {new Date(client.archived_at).toLocaleDateString(dateLocale)}
                    </p>
                    {client.reactivation_sent_at && (
                      <p className="flex items-center gap-1.5 text-xs font-semibold tabular-nums">
                        <Sparkles className="h-3.5 w-3.5" />
                        {lang === 'en' ? 'Offer sent' : 'Предложение отправлено'} {new Date(client.reactivation_sent_at).toLocaleDateString(dateLocale)}
                      </p>
                    )}
                  </div>
                  {onUnarchiveClient && (
                    <Button variant="outline" onClick={onUnarchiveClient} className="w-full sm:w-auto">
                      <ArchiveRestore />
                      {lang === 'en' ? 'Restore to active' : 'Вернуть в активные'}
                    </Button>
                  )}
                </div>
              </section>
            )}

            {/* Danger zone — kept apart from everyday editing */}
            {((!client.archived_at && onArchiveClient) || onDeleteClient) && (
              <section aria-labelledby={fieldId('danger')} className="space-y-4 border border-destructive/40 p-4">
                <h3 id={fieldId('danger')} className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-destructive">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {lang === 'en' ? 'Danger zone' : 'Опасные действия'}
                </h3>
                {!client.archived_at && onArchiveClient && (
                  <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_15rem] md:items-center md:gap-6">
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold">{lang === 'en' ? 'Move to archive' : 'Перенести в архив'}</p>
                      <p className="text-xs text-muted-foreground">
                        {lang === 'en' ? 'Hidden from the active list, all data is kept. Can be restored.' : 'Скроется из активных, данные сохранятся. Можно вернуть.'}
                      </p>
                    </div>
                    <ArchiveClientButton onArchive={onArchiveClient} lang={lang} />
                  </div>
                )}
                {onDeleteClient && (
                  <div className={`grid gap-2 md:grid-cols-[minmax(0,1fr)_15rem] md:items-center md:gap-6 ${!client.archived_at && onArchiveClient ? 'border-t border-destructive/20 pt-4' : ''}`}>
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold">{lang === 'en' ? 'Delete client' : 'Удалить клиента'}</p>
                      <p className="text-xs text-muted-foreground">
                        {lang === 'en' ? 'Removes the account and its data. This cannot be undone.' : 'Удаляет аккаунт и его данные. Отменить нельзя.'}
                      </p>
                    </div>
                    <DeleteClientButton onDeleteClient={onDeleteClient} lang={lang} />
                  </div>
                )}
              </section>
            )}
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
        return (
          <div className="space-y-5">
            {/* Contact strip — compact */}
            {(realClientEmail || client.phone) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {realClientEmail && <span className="flex min-w-0 items-center gap-1.5"><Mail className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{realClientEmail}</span></span>}
                {client.phone && <span className="flex items-center gap-1.5 tabular-nums"><Phone className="h-3.5 w-3.5 shrink-0" />{client.phone}</span>}
              </div>
            )}

            <UnlimitedMembershipPanel
              userId={client.user_id}
              memberships={memberships}
              lang={lang}
              onChange={onSessionChange}
            />

            {/* PACKAGE — primary action zone */}
            <div className="space-y-3 lg:max-w-2xl">
              <p className={sectionTitle}>
                {lang === 'en' ? 'Package' : 'Пакет'}
              </p>
              {debt > 0 && (
                <div className="border border-destructive/30 bg-destructive/10 px-3 py-2">
                  <p className="text-xs font-bold text-destructive tabular-nums">
                    −{debt} {lang === 'en' ? `session${debt > 1 ? 's' : ''}` : 'занятий'}
                    <span className="font-normal text-destructive/80 ml-1">
                      {lang === 'en' ? '· auto-deducts on next pkg' : '· спишется при новом'}
                    </span>
                  </p>
                </div>
              )}
              {activePkg ? (
                <div className="border border-border bg-secondary/40 p-3">
                  <div className="flex items-center justify-between gap-3 mb-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{activePkg.package_name}</p>
                      {activePkg.price_paid != null && (
                        <p className="text-xs text-muted-foreground tabular-nums">€{activePkg.price_paid}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <p className="text-right leading-tight">
                        <span className="block text-base font-bold tabular-nums text-foreground">{activePkg.used_sessions}<span className="text-muted-foreground font-normal">/{activePkg.total_sessions}</span></span>
                        <span className="block text-[10px] text-muted-foreground">{lang === 'en' ? 'used' : 'использовано'}</span>
                      </p>
                      <button
                        onClick={() => onDeletePackage(activePkg.id)}
                        className="flex h-10 w-10 items-center justify-center text-destructive hover:bg-destructive/10 transition-colors"
                        aria-label={lang === 'en' ? 'Delete package' : 'Удалить пакет'}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="h-1.5 bg-secondary rounded-full overflow-hidden mb-3">
                    <div className="h-full bg-primary rounded-full transition-all"
                      style={{ width: `${Math.max(0, Math.min(100, ((activePkg.total_sessions - activePkg.used_sessions) / activePkg.total_sessions) * 100))}%` }} />
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => onAddSession(activePkg.id, 1)}
                      aria-label={lang === 'en' ? 'Return one session' : 'Вернуть одно занятие'}
                      className="flex h-11 flex-1 items-center justify-center gap-1 border border-foreground text-foreground hover:bg-foreground hover:text-background transition-colors">
                      <Plus className="w-4 h-4" />
                    </button>
                    <button onClick={() => onAddSession(activePkg.id, -1)}
                      aria-label={lang === 'en' ? 'Deduct one session' : 'Списать одно занятие'}
                      className="flex h-11 flex-1 items-center justify-center gap-1 border border-border bg-background text-foreground hover:bg-secondary transition-colors">
                      <Minus className="w-4 h-4" />
                    </button>
                    <ConfirmSendButton
                      onSend={onSendRemaining}
                      lang={lang}
                      label={lang === 'en' ? 'Send' : 'Отчёт'}
                      confirmLabel={lang === 'en' ? 'Send "remaining sessions"?' : 'Отправить «остаток занятий»?'}
                      className="flex h-11 items-center gap-1.5 border border-border px-3 text-xs font-semibold text-foreground hover:bg-secondary transition-colors"
                    />

                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {lang === 'en' ? 'No active package' : 'Активного пакета нет'}
                </p>
              )}
              {/* New package inline */}
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`new-pkg-sessions-${client.user_id}`} className="text-xs">{lang === 'en' ? 'Sessions' : 'Занятий'}</Label>
                  <Input id={`new-pkg-sessions-${client.user_id}`} type="number" inputMode="numeric" min={1}
                    disabled={newPkgUnlimited}
                    value={newPkgName} onChange={e => setNewPkgName(e.target.value)} className="tabular-nums" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`new-pkg-price-${client.user_id}`} className="text-xs">{lang === 'en' ? 'Amount paid, €' : 'Оплачено, €'}</Label>
                  <Input id={`new-pkg-price-${client.user_id}`} type="number" inputMode="numeric" min={0} step={1}
                    value={newPkgPrice} onChange={e => setNewPkgPrice(e.target.value)} className="tabular-nums" />
                </div>
                <Button onClick={handleCreatePackage} disabled={!newPkgUnlimited && !newPkgName.trim()}>
                  {lang === 'en' ? 'New' : 'Новый'}
                </Button>
              </div>
              {newPkgUnlimited && (
                <p className="text-xs text-muted-foreground" role="status">
                  {lang === 'en' ? 'Unlimited · 30 days from assignment. No session count needed.' : 'Безлимит · 30 дней с назначения. Количество занятий не нужно.'}
                </p>
              )}

            </div>

            {/* BODY QUICK INPUT */}
            <div className="space-y-2 border-t border-border pt-2">
              <button onClick={() => setQuickBodyOpen(v => !v)} aria-expanded={quickBodyOpen}
                className="flex min-h-11 w-full items-center justify-between">
                <span className={`${sectionTitle} flex items-center gap-1.5`}>
                  <Ruler className="h-3.5 w-3.5" />
                  {lang === 'en' ? 'Log measurements' : 'Записать замеры'}
                </span>
                <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${quickBodyOpen ? 'rotate-180' : ''}`} />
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

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="border-t border-foreground/15"
    >
      {/* Section tabs: four always visible, the rest under "More" on narrow screens and inline on wide ones */}
      <div ref={tabsRef} className="border-b border-border scroll-mt-6">
        <div role="group" aria-label={lang === 'en' ? 'Client sections' : 'Разделы клиента'} className="grid grid-cols-5 gap-1 p-2 lg:flex lg:flex-wrap lg:px-4">
          {primaryTabs.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <Button
                variant="ghost"
                key={tab.id}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => { setActiveTab(tab.id); setMoreOpen(false); }}
                className={`h-auto min-h-12 min-w-0 flex-col gap-1 whitespace-normal px-0.5 py-1.5 text-[11px] font-semibold leading-tight sm:flex-row sm:gap-1.5 sm:px-3 sm:text-xs lg:min-h-10 ${tabTone(isActive)}`}
              >
                {tab.icon}
                {lang === 'en' ? tab.labelEn : tab.labelRu}
              </Button>
            );
          })}
          {moreTabs.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <Button
                variant="ghost"
                key={tab.id}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => { setActiveTab(tab.id); setMoreOpen(false); }}
                className={`hidden min-h-10 gap-1.5 px-3 text-xs font-semibold lg:inline-flex ${tabTone(isActive)}`}
              >
                {tab.icon}
                {lang === 'en' ? tab.labelEn : tab.labelRu}
              </Button>
            );
          })}
          <Button
            variant="ghost"
            onClick={() => setMoreOpen(open => !open)}
            aria-expanded={moreOpen}
            aria-controls={`client-more-${client.user_id}`}
            className={`h-auto min-h-12 min-w-0 flex-col gap-1 whitespace-normal px-0.5 py-1.5 text-[11px] font-semibold leading-tight sm:flex-row sm:gap-1.5 sm:px-3 sm:text-xs lg:hidden ${tabTone(moreTabs.some(t => t.id === activeTab))}`}
          >
            <MoreHorizontal />
            <span className="inline-flex items-center gap-0.5">
              {lang === 'en' ? 'More' : 'Ещё'}
              <ChevronDown className={`!size-3 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
            </span>
          </Button>
        </div>
        {moreOpen && (
              <div id={`client-more-${client.user_id}`} className="grid grid-cols-1 gap-1 border-t border-border px-2 py-2 sm:grid-cols-3 lg:hidden">
                {moreTabs.map(tab => {
                  const isActive = activeTab === tab.id;
                  return (
                    <Button
                      variant="ghost"
                      key={tab.id}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => { setActiveTab(tab.id); setMoreOpen(false); }}
                      className={`h-11 w-full justify-start gap-2 px-3 text-sm font-semibold ${
                        isActive ? 'bg-secondary text-foreground' : 'text-foreground hover:bg-secondary/60'
                      }`}
                    >
                      {tab.icon}
                      {lang === 'en' ? tab.labelEn : tab.labelRu}
                    </Button>
                  );
                })}
              </div>
        )}
      </div>


      {/* Tab content */}
      <div className="px-4 py-4 lg:px-6 lg:py-5">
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
      <div className="flex-1 space-y-1.5">
        <p className="text-xs text-center text-muted-foreground font-semibold">{confirmLabel}</p>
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
            className="h-11 flex-1 bg-primary text-primary-foreground text-xs font-bold disabled:opacity-50"
          >
            {sending ? (lang === 'en' ? 'Sending…' : 'Отправка…') : lang === 'en' ? 'Send' : 'Отправить'}
          </button>
          <button
            disabled={sending}
            onClick={() => setConfirming(false)}
            className="h-11 flex-1 bg-secondary text-foreground text-xs font-bold disabled:opacity-50"
          >
            {lang === 'en' ? 'Cancel' : 'Отмена'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button onClick={() => setConfirming(true)} className={className}>
      <Send className="h-3.5 w-3.5" /> {label}
    </button>
  );
};

const DeleteClientButton = ({ onDeleteClient, lang }: { onDeleteClient: () => void; lang: string }) => {

  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="w-full space-y-2">
        <p className="text-sm text-destructive font-semibold text-center">
          {lang === 'en' ? 'Are you sure?' : 'Вы уверены?'}
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => { setConfirming(false); onDeleteClient(); }}
            className="h-11 flex-1 bg-destructive text-destructive-foreground text-sm font-bold hover:bg-destructive/90 transition-colors"
          >
            {lang === 'en' ? 'Yes, delete' : 'Да, удалить'}
          </button>
          <button
            onClick={() => setConfirming(false)}
            className="h-11 flex-1 bg-secondary text-foreground text-sm font-bold hover:bg-secondary/80 transition-colors"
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
      className="flex h-11 w-full items-center justify-center gap-2 border border-destructive text-destructive text-sm font-bold hover:bg-destructive hover:text-destructive-foreground transition-colors"
    >
      <Trash2 className="h-4 w-4" /> {lang === 'en' ? 'Delete client' : 'Удалить клиента'}
    </button>
  );
};

const ArchiveClientButton = ({ onArchive, lang }: { onArchive: () => void; lang: string }) => {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="w-full space-y-2">
        <p className="text-sm text-foreground font-semibold text-center">
          {lang === 'en' ? 'Move to archive?' : 'В архив?'}
        </p>
        <p className="text-xs text-muted-foreground text-center">
          {lang === 'en'
            ? 'Client will be hidden from active list but data is kept.'
            : 'Клиент скроется из активных, данные сохранятся.'}
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => { setConfirming(false); onArchive(); }}
            className="h-11 flex-1 bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition-colors"
          >
            {lang === 'en' ? 'Yes, archive' : 'Да, в архив'}
          </button>
          <button
            onClick={() => setConfirming(false)}
            className="h-11 flex-1 bg-secondary text-foreground text-sm font-bold hover:bg-secondary/80 transition-colors"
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
      className="flex h-11 w-full items-center justify-center gap-2 border border-border text-foreground text-sm font-bold hover:bg-secondary transition-colors"
    >
      <Archive className="h-4 w-4" /> {lang === 'en' ? 'Move to archive' : 'В архив'}
    </button>
  );
};

export default ClientDetailAccordion;
