import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Package, CalendarDays, Ruler, Activity, ClipboardCheck, Send, Plus, Minus, Trash2, Save, KeyRound, Loader2, UtensilsCrossed, Phone, Mail, User, Archive, ArchiveRestore, Sparkles, MoreHorizontal, ChevronDown } from 'lucide-react';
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
  onSendReactivation?: () => void;
}

type TabId = 'overview' | 'nutrition' | 'schedule' | 'body' | 'ledger' | 'tests' | 'info';

// Primary tabs — daily-use for trainer
const primaryTabs: { id: TabId; icon: React.ReactNode; labelEn: string; labelRu: string }[] = [
  { id: 'overview', icon: <Package className="w-3.5 h-3.5" />, labelEn: 'Overview', labelRu: 'Главное' },
  { id: 'nutrition', icon: <UtensilsCrossed className="w-3.5 h-3.5" />, labelEn: 'Food', labelRu: 'Питание' },
  { id: 'body', icon: <Ruler className="w-3.5 h-3.5" />, labelEn: 'Body', labelRu: 'Замеры' },
];

// Secondary — hidden under "More"
const moreTabs: { id: TabId; icon: React.ReactNode; labelEn: string; labelRu: string }[] = [
  { id: 'schedule', icon: <CalendarDays className="w-3.5 h-3.5" />, labelEn: 'Schedule', labelRu: 'Расписание' },
  { id: 'ledger', icon: <Activity className="w-3.5 h-3.5" />, labelEn: 'Session history', labelRu: 'История списаний' },
  { id: 'tests', icon: <ClipboardCheck className="w-3.5 h-3.5" />, labelEn: 'Tests', labelRu: 'Тесты' },
  { id: 'info', icon: <User className="w-3.5 h-3.5" />, labelEn: 'Account', labelRu: 'Аккаунт' },
];


const ClientDetailAccordion = ({
  client,
  clientPkgs,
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
  onSendReactivation,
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
    const parsed = parseInt(newPkgName.trim(), 10);
    if (!parsed || parsed <= 0) {
      toast({ title: lang === 'en' ? 'Enter a number' : 'Введите число', variant: 'destructive' });
      return;
    }
    const price = newPkgPrice.trim() ? parseFloat(newPkgPrice.trim()) : null;
    if (price !== null && (isNaN(price) || price < 0)) {
      toast({ title: lang === 'en' ? 'Invalid price' : 'Неверная сумма', variant: 'destructive' });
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
      case 'info':
        return (
          <div className="space-y-3">
            {/* Editable contact info */}
            <div className="space-y-2">
              <div className="flex gap-2 items-center">
                <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder={lang === 'en' ? 'Full name' : 'Имя и фамилия'}
                  className="flex-1 bg-secondary/50 border border-border/50 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-primary/50"
                />
              </div>
              <div className="flex gap-2 items-center">
                <Phone className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder={lang === 'en' ? 'Phone' : 'Телефон'}
                  className="flex-1 bg-secondary/50 border border-border/50 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-primary/50"
                />
              </div>
              <div className="flex gap-2 items-center">
                <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder={lang === 'en' ? 'Email (for password recovery)' : 'Email (для восстановления пароля)'}
                  className="flex-1 bg-secondary/50 border border-border/50 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-primary/50"
                />
              </div>
              <button
                onClick={saveProfile}
                disabled={!profileDirty || savingProfile}
                className="w-full flex items-center justify-center gap-1.5 bg-primary text-primary-foreground text-xs font-bold py-2 rounded-lg disabled:opacity-40 transition-opacity"
              >
                {savingProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {lang === 'en' ? 'Save' : 'Сохранить'}
              </button>
            </div>


            {/* Reset password */}
            {!showResetPw ? (
              <button
                onClick={() => setShowResetPw(true)}
                className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
              >
                <KeyRound className="w-3 h-3" />
                {lang === 'en' ? 'Reset password' : 'Сбросить пароль'}
              </button>
            ) : null}
            {!showResetPw ? (
              <button
                onClick={handleLoginLink}
                disabled={creatingLink}
                className="flex items-center gap-1.5 text-[11px] text-primary hover:text-primary/80 transition-colors disabled:opacity-50"
              >
                {creatingLink ? <Loader2 className="w-3 h-3 animate-spin" /> : <KeyRound className="w-3 h-3" />}
                {lang === 'en' ? 'Send sign-in link' : 'Ссылка для входа'}
              </button>
            ) : (
              <div className="flex gap-2 items-center">
                <input
                  type="text"
                  placeholder={lang === 'en' ? 'New password' : 'Новый пароль'}
                  value={resetPw}
                  onChange={(e) => setResetPw(e.target.value)}
                  className="flex-1 bg-secondary/50 border border-border/50 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-primary/50"
                />
                <button
                  onClick={handleResetPassword}
                  disabled={resettingPw}
                  className="text-xs font-bold text-primary hover:text-primary/80 transition-colors disabled:opacity-50"
                >
                  {resettingPw ? <Loader2 className="w-3 h-3 animate-spin" /> : (lang === 'en' ? 'Set' : 'ОК')}
                </button>
                <button
                  onClick={() => { setShowResetPw(false); setResetPw(''); }}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Notifications moved to the "Package" tab to avoid accidental sends */}


            {/* Archive status banner (when archived) */}
            {client.archived_at && (
              <div className="pt-2 space-y-2">
                <div className="bg-secondary/40 border border-border/50 rounded-xl p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                    <Archive className="w-3 h-3" />
                    {lang === 'en' ? 'In archive' : 'В архиве'}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {lang === 'en' ? 'Since' : 'С'} {new Date(client.archived_at).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ru-RU')}
                  </p>
                  {client.reactivation_sent_at && (
                    <p className="text-[11px] text-primary font-semibold flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      {lang === 'en' ? 'Offer sent' : 'Предложение отправлено'} {new Date(client.reactivation_sent_at).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ru-RU')}
                    </p>
                  )}
                </div>

                {onSendReactivation && (
                  <ReactivationButton
                    onSend={onSendReactivation}
                    lang={lang}
                    alreadySent={!!client.reactivation_sent_at}
                  />
                )}

                {onUnarchiveClient && (
                  <button
                    onClick={onUnarchiveClient}
                    className="w-full bg-primary/10 border border-primary/30 text-primary text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1.5 hover:bg-primary/20 transition-colors"
                  >
                    <ArchiveRestore className="w-3.5 h-3.5" />
                    {lang === 'en' ? 'Restore to active' : 'Вернуть в активные'}
                  </button>
                )}
              </div>
            )}

            {/* Archive (only when active) */}
            {!client.archived_at && onArchiveClient && (
              <ArchiveClientButton onArchive={onArchiveClient} lang={lang} />
            )}

            {/* Delete client */}
            {onDeleteClient && (
              <DeleteClientButton onDeleteClient={onDeleteClient} lang={lang} />
            )}
          </div>
        );

      case 'overview': {
        const sortedPkgs = [...clientPkgs].sort(
          (a: any, b: any) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
        );
        const latestPkg = sortedPkgs[0];
        const debt = latestPkg ? Math.max(0, latestPkg.used_sessions - latestPkg.total_sessions) : 0;
        const activePkg = sortedPkgs.find(p => p.is_active) || sortedPkgs[0];
        return (
          <div className="space-y-3">
            {/* Contact strip — compact */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              {realClientEmail && <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{realClientEmail}</span>}
              {client.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{client.phone}</span>}
            </div>

            {/* PACKAGE — primary action zone */}
            <div className="space-y-2">
              <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">
                {lang === 'en' ? 'Package' : 'Пакет'}
              </p>
              {debt > 0 && (
                <div className="bg-destructive/15 border border-destructive/30 rounded-lg px-3 py-1.5">
                  <p className="text-[11px] font-bold text-destructive">
                    −{debt} {lang === 'en' ? `session${debt > 1 ? 's' : ''}` : 'занятий'}
                    <span className="font-normal text-destructive/70 ml-1">
                      {lang === 'en' ? '· auto-deducts on next pkg' : '· спишется при новом'}
                    </span>
                  </p>
                </div>
              )}
              {activePkg ? (
                <div className="bg-secondary/50 rounded-xl p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{activePkg.package_name}</p>
                      {activePkg.price_paid != null && (
                        <p className="text-[10px] text-muted-foreground">€{activePkg.price_paid}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <p className="text-xs font-bold text-foreground">{activePkg.used_sessions}<span className="text-muted-foreground font-normal">/{activePkg.total_sessions}</span></p>
                      <button
                        onClick={() => onDeletePackage(activePkg.id)}
                        className="w-6 h-6 rounded-md bg-destructive/10 flex items-center justify-center text-destructive hover:bg-destructive/20 transition-colors"
                        aria-label={lang === 'en' ? 'Delete package' : 'Удалить пакет'}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="h-1.5 bg-secondary rounded-full overflow-hidden mb-2.5">
                    <div className="h-full gradient-primary rounded-full transition-all"
                      style={{ width: `${Math.max(0, Math.min(100, ((activePkg.total_sessions - activePkg.used_sessions) / activePkg.total_sessions) * 100))}%` }} />
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => onAddSession(activePkg.id, 1)}
                      className="flex-1 bg-primary/20 text-primary text-xs font-bold py-1.5 rounded-lg flex items-center justify-center gap-1 hover:bg-primary/30 transition-colors">
                      <Plus className="w-4 h-4" />
                    </button>
                    <button onClick={() => onAddSession(activePkg.id, -1)}
                      className="flex-1 bg-secondary text-foreground text-xs font-bold py-1.5 rounded-lg flex items-center justify-center gap-1 hover:bg-secondary/80 transition-colors">
                      <Minus className="w-4 h-4" />
                    </button>
                    <ConfirmSendButton
                      onSend={onSendRemaining}
                      lang={lang}
                      label={lang === 'en' ? 'Send' : 'Отчёт'}
                      confirmLabel={lang === 'en' ? 'Send "remaining sessions"?' : 'Отправить «остаток занятий»?'}
                      className="bg-primary/10 border border-primary/30 text-primary text-[10px] font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1 hover:bg-primary/20 transition-colors"
                    />

                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground italic px-1">
                  {lang === 'en' ? 'No active package' : 'Активного пакета нет'}
                </p>
              )}
              {/* New package inline */}
              <div className="flex gap-1.5">
                <input type="number" min={1} placeholder={lang === 'en' ? 'Sessions' : 'Занятий'}
                  value={newPkgName} onChange={e => setNewPkgName(e.target.value)}
                  className="flex-1 bg-background border border-border/50 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-primary/50" />
                <input type="number" min={0} step={1} placeholder="€"
                  value={newPkgPrice} onChange={e => setNewPkgPrice(e.target.value)}
                  className="w-16 bg-background border border-border/50 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-primary/50" />
                <button onClick={handleCreatePackage} disabled={!newPkgName.trim()}
                  className="gradient-primary text-primary-foreground text-xs font-bold py-1.5 px-3 rounded-lg disabled:opacity-40">
                  {lang === 'en' ? 'New' : 'Новый'}
                </button>
              </div>
              <div className="flex gap-1.5">
                <ConfirmSendButton
                  onSend={onSendRenewal}
                  lang={lang}
                  label={lang === 'en' ? 'Renewal' : 'Продление'}
                  confirmLabel={lang === 'en' ? 'Send renewal (training + gym)?' : 'Отправить продление (тренировки + зал)?'}
                  className="flex-1 bg-accent/10 border border-accent/30 text-accent-foreground text-[10px] font-bold py-1.5 rounded-lg flex items-center justify-center gap-1 hover:bg-accent/20 transition-colors"
                />
              </div>

            </div>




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
                  className="flex-1 bg-background border border-border/50 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-primary/50" />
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
                          ? 'Auto is on, but height / date of birth / weight are missing — add them below or set the goal manually.'
                          : 'Авторасчёт включён, но нет роста / даты рождения / веса — добавьте их ниже или задайте норму вручную.')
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

            {/* BODY QUICK INPUT */}
            <div className="space-y-2">
              <button onClick={() => setQuickBodyOpen(v => !v)}
                className="w-full flex items-center justify-between">
                <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  <Ruler className="w-3 h-3" />
                  {lang === 'en' ? 'Log measurements' : 'Записать замеры'}
                </p>
                <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${quickBodyOpen ? 'rotate-180' : ''}`} />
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
        return <ClientSchedule userId={client.user_id} lang={lang} onSessionChange={onSessionChange} />;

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
      className="border-t border-border/30"
    >
      {/* Primary tabs + More menu */}
      <div ref={tabsRef} className="border-b border-border/20 scroll-mt-6">
        <div className="flex flex-wrap items-center gap-0.5 px-3 py-2">
          {primaryTabs.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <Button
                variant="ghost"
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setMoreOpen(false); }}
                className={`h-10 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50'
                }`}
              >
                {tab.icon}
                {lang === 'en' ? tab.labelEn : tab.labelRu}
              </Button>
            );
          })}
          <div className="ml-auto relative">
            <Button
              variant="ghost"
              onClick={() => setMoreOpen(open => !open)}
              aria-expanded={moreOpen}
              aria-controls={`client-more-${client.user_id}`}
              className={`h-10 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                moreTabs.some(t => t.id === activeTab)
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50'
              }`}
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
              {lang === 'en' ? 'More' : 'Ещё'}
              <ChevronDown className={`w-3 h-3 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
            </Button>
          </div>
        </div>
        {moreOpen && (
              <div id={`client-more-${client.user_id}`} className="grid grid-cols-2 gap-1 px-3 pb-3">
                {moreTabs.map(tab => {
                  const isActive = activeTab === tab.id;
                  return (
                    <Button
                      variant="ghost"
                      key={tab.id}
                      onClick={() => { setActiveTab(tab.id); setMoreOpen(false); }}
                      className={`h-auto min-h-11 w-full justify-start gap-2 px-2 py-2 text-[11px] font-semibold text-left whitespace-normal transition-colors ${
                        isActive ? 'bg-primary/15 text-primary' : 'text-foreground hover:bg-secondary/60'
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
      <div className="px-4 py-3">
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
      <div className="flex-1 space-y-1">
        <p className="text-[10px] text-center text-muted-foreground font-semibold">{confirmLabel}</p>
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
            className="flex-1 gradient-primary text-primary-foreground text-[10px] font-bold py-1.5 rounded-lg disabled:opacity-50"
          >
            {sending ? (lang === 'en' ? 'Sending…' : 'Отправка…') : lang === 'en' ? 'Send' : 'Отправить'}
          </button>
          <button
            disabled={sending}
            onClick={() => setConfirming(false)}
            className="flex-1 bg-secondary text-foreground text-[10px] font-bold py-1.5 rounded-lg disabled:opacity-50"
          >
            {lang === 'en' ? 'Cancel' : 'Отмена'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button onClick={() => setConfirming(true)} className={className}>
      <Send className="w-3 h-3" /> {label}
    </button>
  );
};

const DeleteClientButton = ({ onDeleteClient, lang }: { onDeleteClient: () => void; lang: string }) => {

  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="w-full mt-2 space-y-1.5">
        <p className="text-xs text-destructive font-semibold text-center">
          {lang === 'en' ? 'Are you sure?' : 'Вы уверены?'}
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => { setConfirming(false); onDeleteClient(); }}
            className="flex-1 bg-destructive text-destructive-foreground text-xs font-bold py-2.5 rounded-xl hover:bg-destructive/90 transition-colors"
          >
            {lang === 'en' ? 'Yes, delete' : 'Да, удалить'}
          </button>
          <button
            onClick={() => setConfirming(false)}
            className="flex-1 bg-secondary text-foreground text-xs font-bold py-2.5 rounded-xl hover:bg-secondary/80 transition-colors"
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
      className="w-full mt-2 bg-destructive/10 border border-destructive/30 text-destructive text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1.5 hover:bg-destructive/20 transition-colors"
    >
      <Trash2 className="w-3.5 h-3.5" /> {lang === 'en' ? 'Delete client' : 'Удалить клиента'}
    </button>
  );
};

const ArchiveClientButton = ({ onArchive, lang }: { onArchive: () => void; lang: string }) => {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="w-full mt-2 space-y-1.5">
        <p className="text-xs text-foreground font-semibold text-center">
          {lang === 'en' ? 'Move to archive?' : 'В архив?'}
        </p>
        <p className="text-[11px] text-muted-foreground text-center">
          {lang === 'en'
            ? 'Client will be hidden from active list but data is kept.'
            : 'Клиент скроется из активных, данные сохранятся.'}
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => { setConfirming(false); onArchive(); }}
            className="flex-1 bg-primary text-primary-foreground text-xs font-bold py-2.5 rounded-xl hover:bg-primary/90 transition-colors"
          >
            {lang === 'en' ? 'Yes, archive' : 'Да, в архив'}
          </button>
          <button
            onClick={() => setConfirming(false)}
            className="flex-1 bg-secondary text-foreground text-xs font-bold py-2.5 rounded-xl hover:bg-secondary/80 transition-colors"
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
      className="w-full mt-2 bg-secondary/50 border border-border/50 text-foreground text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1.5 hover:bg-secondary/80 transition-colors"
    >
      <Archive className="w-3.5 h-3.5" /> {lang === 'en' ? 'Move to archive' : 'В архив'}
    </button>
  );
};

const ReactivationButton = ({ onSend, lang, alreadySent }: { onSend: () => void; lang: string; alreadySent: boolean }) => {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="w-full space-y-1.5">
        <p className="text-xs text-foreground font-semibold text-center">
          {lang === 'en' ? 'Send -20% offer in Telegram?' : 'Отправить предложение -20% в Telegram?'}
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => { setConfirming(false); onSend(); }}
            className="flex-1 bg-primary text-primary-foreground text-xs font-bold py-2.5 rounded-xl hover:bg-primary/90 transition-colors"
          >
            {lang === 'en' ? 'Yes, send' : 'Да, отправить'}
          </button>
          <button
            onClick={() => setConfirming(false)}
            className="flex-1 bg-secondary text-foreground text-xs font-bold py-2.5 rounded-xl hover:bg-secondary/80 transition-colors"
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
      className="w-full bg-primary text-primary-foreground text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1.5 hover:bg-primary/90 transition-colors"
    >
      <Sparkles className="w-3.5 h-3.5" />
      {alreadySent
        ? (lang === 'en' ? 'Send offer again' : 'Отправить предложение ещё раз')
        : (lang === 'en' ? 'Send -20% offer' : 'Отправить -20%')}
    </button>
  );
};

export default ClientDetailAccordion;
