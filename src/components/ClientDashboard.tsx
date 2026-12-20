import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CalendarDays, LogOut, ClipboardCheck, Camera,
  History, ChevronRight, ChevronDown, RotateCw, XCircle, Loader2,
  TrendingUp, TrendingDown, Minus, Dumbbell,
  ShoppingCart, Trophy, Settings, Plus, Calculator, AlertTriangle, Info, Check, X,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import StoredAvatarImg from '@/components/StoredAvatarImg';
import { computeNutritionTotals, FIBER_GOAL_G } from '@/lib/nutritionTotals';
import { localizeName } from '@/lib/nameTransliterate';
import LocalTimeLine from './LocalTimeLine';
import { findUnlimitedFor, pickDisplayMembership, unlimitedDaysLeft, unlimitedPeriod, unlimitedState } from '../../supabase/functions/_shared/unlimitedMembership';
import { hoursUntilCyprus } from '@/lib/cyprusTime';
import { buildAgenda, cyprusNow, daysBetween, packageStatus, packageDaysLeft, pluralRu } from '@/lib/clientAgenda';

import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import BodyMeasurementsDetail from './BodyMeasurementsDetail';
import ClientTestHistory from './ClientTestHistory';
import BookingModal from './BookingModal';
import NutritionDiary from './NutritionDiary';
import NutritionCalcInfo from './NutritionCalcInfo';
import { useNutritionTargets } from '@/hooks/useNutritionTargets';
import FaceHint from './FaceHint';
import { isIosSafariBrowser } from '@/lib/iosInstall';
import LanguageSwitch from './LanguageSwitch';
import { UtensilsCrossed, ArrowRight } from 'lucide-react';
import AchievementsWidget from './AchievementsWidget';
import AvatarTierBadge, { highestTierFromKeys, type Tier } from './AvatarTierBadge';
import SessionLedgerHistory from './SessionLedgerHistory';
import HintDot, { markHintSeen } from './HintDot';
import ClientSettings from './ClientSettings';
import AddEmailCard, { hasRealEmail } from './AddEmailCard';
import { Button } from '@/components/ui/button';



/* ──────────────────────── Sparkline ──────────────────────── */
const Sparkline = ({ data, color = 'hsl(var(--primary))', height = 28, width = 80 }: { data: number[]; color?: string; height?: number; width?: number }) => {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((v - min) / range) * (height - 4) - 2;
    return `${x},${y}`;
  }).join(' ');
  return (
    <svg width={width} height={height} className="overflow-visible">
      <polyline fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" points={points} />
      {/* Dot on last point */}
      <circle cx={(data.length - 1) / (data.length - 1) * width} cy={height - ((data[data.length - 1] - min) / range) * (height - 4) - 2} r="2.5" fill={color} />
    </svg>
  );
};

/* ──────────────────────── History grouped by month ──────────────────────── */
const HistoryByMonth = ({
  sessions,
  lang,
}: {
  sessions: Array<{ id: string; session_date: string; session_time: string | null }>;
  lang: 'en' | 'ru';
}) => {
  const groups = useMemo(() => {
    const map = new Map<string, typeof sessions>();
    for (const s of sessions) {
      const key = s.session_date.slice(0, 7); // YYYY-MM
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [sessions]);

  const [open, setOpen] = useState<Record<string, boolean>>(() =>
    groups[0] ? { [groups[0][0]]: true } : {}
  );

  if (sessions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <Dumbbell className="w-10 h-10 text-muted-foreground/30 mb-3" />
        <p className="text-sm text-muted-foreground">
          {lang === 'en' ? 'No completed sessions yet' : 'Пока нет завершённых тренировок'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {groups.map(([monthKey, items]) => {
        const isOpen = !!open[monthKey];
        const monthLabel = new Date(monthKey + '-01T12:00:00').toLocaleDateString(
          lang === 'en' ? 'en-US' : 'ru-RU',
          { month: 'long', year: 'numeric' }
        );
        return (
          <div key={monthKey} className="bg-card border border-border/30 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setOpen(prev => ({ ...prev, [monthKey]: !prev[monthKey] }))}
              className="w-full flex items-center gap-3 p-3.5 hover:bg-muted/30 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <CalendarDays className="w-3.5 h-3.5 text-primary/60" />
              </div>
              <div className="flex-1 text-left">
                <div className="text-sm font-medium text-foreground capitalize">{monthLabel}</div>
                <div className="text-xs text-muted-foreground">
                  {items.length} {lang === 'en' ? 'sessions' : 'тренировок'}
                </div>
              </div>
              <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
              <div className="border-t border-border/30 p-2 space-y-1.5">
                {items.map(s => (
                  <div key={s.id} className="flex items-center gap-3 px-2 py-2 rounded-lg">
                    <span className="text-xs text-primary/50 w-4">✓</span>
                    <span className="text-sm text-foreground flex-1">
                      {new Date(s.session_date + 'T12:00:00').toLocaleDateString(
                        lang === 'en' ? 'en-US' : 'ru-RU',
                        { day: 'numeric', month: 'long', weekday: 'short' }
                      )}
                      {s.session_time ? ` · ${s.session_time.slice(0, 5)}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

interface ScheduledSession {
  id: string;
  session_date: string;
  session_time: string | null;
  is_recurring: boolean;
  recurrence_day: number | null;
  recurrence_time: string | null;
  is_deducted: boolean;
  recurrence_end_date?: string | null;
  recurring_exceptions?: string[] | null;
  duration_minutes?: number | null;
  created_at?: string | null;
}

interface ClientPackage {
  id: string;
  package_name: string;
  total_sessions: number;
  used_sessions: number;
  is_active: boolean;
  expires_at: string | null;
  package_type?: string | null;
  activated_at?: string | null;
  created_at?: string | null;
}

const DAY_NAMES_RU = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const DAY_NAMES_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/* ──────────────────────── Fullscreen Module ──────────────────────── */
interface FullscreenModuleProps {
  open: boolean;
  onClose: () => void;
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}

const FullscreenModule = ({ open, onClose, title, icon, children }: FullscreenModuleProps) => (
  <AnimatePresence>
    {open && (
      <motion.div
        initial={{ opacity: 0, y: '100%' }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="fixed inset-0 z-50 bg-background overflow-y-auto"
      >
        <div className="sticky top-0 z-10 bg-background border-b border-border/30">
          <div className="flex items-center gap-3 px-5 py-4" style={{ paddingTop: 'max(env(safe-area-inset-top, 16px), 16px)' }}>
            <button type="button" onClick={onClose} aria-label="Back" className="-ml-3 -my-2 w-11 h-11 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <ChevronRight className="w-5 h-5 rotate-180" />
            </button>
            {icon}
            <h2 className="text-base font-bold text-foreground flex-1 truncate">{title}</h2>
            <LanguageSwitch />
          </div>
        </div>

        <div className="px-5 py-4 pb-32">
          {children}
        </div>
      </motion.div>
    )}
  </AnimatePresence>
);

/* ──────────────────────── Main Dashboard ──────────────────────── */
interface ClientDashboardProps {
  forceClientView?: boolean;
  onNavigate?: (section: string) => void;
}

const ClientDashboard = ({ forceClientView = false, onNavigate }: ClientDashboardProps) => {
  const showInstallHint = !forceClientView && isIosSafariBrowser();
  const { user, profile, isTrainer, loading: authLoading, signOut, refreshProfile } = useAuth();
  const { lang } = useLanguage();
  const { toast } = useToast();

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const nutritionTargets = useNutritionTargets(user?.id);
  const calorieGoal = nutritionTargets.calories || null;
  const [nutritionGoal, setNutritionGoal] = useState<string | null>(null);
  const [macroUnit, setMacroUnit] = useState<'g' | 'pct'>('g');

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [tier, setTier] = useState<Tier>(null);
  const [showAchievements, setShowAchievements] = useState(false);
  const [badgeHint, setBadgeHint] = useState(() => {
    try { return !localStorage.getItem('tier_badge_seen'); } catch { return true; }
  });
  const [pkg, setPkg] = useState<ClientPackage | null>(null);
  const [pkgLoaded, setPkgLoaded] = useState(false);
  const [memberships, setMemberships] = useState<ClientPackage[]>([]);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);
  const [measurementsLoaded, setMeasurementsLoaded] = useState(false);
  const [nutritionLoaded, setNutritionLoaded] = useState(false);
  const [sessions, setSessions] = useState<ScheduledSession[]>([]);
  const [pastSessions, setPastSessions] = useState<ScheduledSession[]>([]);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [measurements, setMeasurements] = useState<any[]>([]);
  const [testsLoaded, setTestsLoaded] = useState(false);
  const [testsReload, setTestsReload] = useState(0);
  const [testResults, setTestResults] = useState<{ overall_percentage: number; created_at: string; test_type?: string | null }[]>([]);
  const [todayKcal, setTodayKcal] = useState<number>(0);
  const [todayMacros, setTodayMacros] = useState<{ protein: number; carbs: number; fat: number; fiber: number }>({ protein: 0, carbs: 0, fat: 0, fiber: 0 });
  const [todayScore, setTodayScore] = useState<number | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingStep, setBookingStep] = useState<'date' | 'my-sessions'>('my-sessions');

  // Fullscreen module states
  const [measurementsOpen, setMeasurementsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [testsOpen, setTestsOpen] = useState(false);
  const [testsInitial, setTestsInitial] = useState<null | 'baseline' | 'progress_2m'>(null);
  const [nutritionOpen, setNutritionOpen] = useState(false);
  const [nutritionAutoAdd, setNutritionAutoAdd] = useState(false);
  const [nutritionRefresh, setNutritionRefresh] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [calcInfoOpen, setCalcInfoOpen] = useState(false);
  


  const [showAllSessions, setShowAllSessions] = useState(false);
  const [balanceExpanded, setBalanceExpanded] = useState(false);

  // Account actions
  const [confirmSignOut, setConfirmSignOut] = useState(false);




  const fileInputRef = useRef<HTMLInputElement>(null);
  const dayNames = lang === 'en' ? DAY_NAMES_EN : DAY_NAMES_RU;

  const fetchSessions = useCallback(async () => {
    if (!user?.id) return;
    // Counted rows are read too; buildAgenda keeps today's occurrences.
    const today = cyprusNow().date;
    const { data, error } = await supabase
      .from('scheduled_sessions').select('*').eq('user_id', user.id)
      .or(`is_recurring.eq.true,session_date.gte.${today}`)
      .order('session_date', { ascending: true });
    if (error) return;
    setSessions((data as ScheduledSession[]) || []);
    setSessionsLoaded(true);
  }, [user?.id]);

  const closeBooking = () => {
    setBookingOpen(false);
    setBookingStep('date');
    // Refresh explicitly: a local booking must not depend on a realtime event.
    // Closing also covers multiple bookings and cancellations inside the modal.
    void fetchSessions();
  };

  // ─── Data loading ───
  useEffect(() => {
    if (!user) return;

    const loadAvatar = async () => {
      const { data } = await supabase.from('profiles').select('avatar_url, daily_calorie_goal, nutrition_goal').eq('user_id', user.id).maybeSingle();
      setAvatarUrl(data?.avatar_url || null);

      setNutritionGoal((data as any)?.nutrition_goal || null);

    };

    const fetchPkg = async () => {
      // Unlimited memberships are a period, not a balance — kept apart from session packages.
      const { data: unlimited } = await supabase
        .from('client_packages').select('*').eq('user_id', user.id).eq('package_type', 'unlimited')
        .order('created_at', { ascending: false });
      setMemberships((unlimited || []) as ClientPackage[]);
      const { data: active } = await supabase
        .from('client_packages').select('*').eq('user_id', user.id).eq('is_active', true).eq('package_type', 'sessions')
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (active) { setPkg(active); setPkgLoaded(true); return; }
      const { data: latest } = await supabase
        .from('client_packages').select('*').eq('user_id', user.id).eq('package_type', 'sessions')
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      setPkg(latest);
      setPkgLoaded(true);
    };

    const fetchPast = async () => {
      // Pull from session_ledger so the full history is visible — scheduled_sessions
      // only stores the latest occurrence for recurring templates.
      const { data: ledger } = await supabase
        .from('session_ledger')
        .select('id, session_id, delta, reason, created_at')
        .eq('user_id', user.id)
        // Charged sessions plus sessions held under an Unlimited membership (recorded with no charge).
        .or('delta.gt.0,reason.eq.unlimited_session')
        .order('created_at', { ascending: false })
        .limit(500);

      const items = (ledger || []).map((row: any) => {
        // Cron runs just after midnight Cyprus, so the Cyprus date of created_at
        // is the actual training day.
        const dateStr = new Date(row.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Nicosia' });
        return {
          id: row.id,
          session_id: row.session_id,
          session_date: dateStr,
          session_time: null,
          reason: row.reason,
        } as any;
      });
      setPastSessions(items);
    };

    const fetchMeasurements = async () => {
      const { data } = await supabase
        .from('body_measurements').select('*').eq('user_id', user.id)
        .order('measured_at', { ascending: false }).limit(50);
      setMeasurements(data || []);
      setMeasurementsLoaded(true);
    };

    const fetchTests = async () => {
      const { data } = await supabase
        .from('test_results').select('overall_percentage, created_at, test_type').eq('user_id', user.id)
        .order('created_at', { ascending: true }).limit(20);
      setTestResults((data || []) as any);
      setTestsLoaded(true);
    };


    const fetchTodayKcal = () => setNutritionRefresh((n) => n + 1);


    const fetchTier = async () => {
      const { data } = await supabase
        .from('client_achievements').select('achievement_key')
        .eq('user_id', user.id)
        .like('achievement_key', 'nutrition_quality_week_%');
      setTier(highestTierFromKeys((data || []).map((r: any) => r.achievement_key)));
    };

    loadAvatar(); fetchPkg(); fetchSessions(); fetchPast(); fetchMeasurements(); fetchTests();
    fetchTodayKcal(); fetchTier();

    const channel = supabase
      .channel('dashboard-sessions')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scheduled_sessions', filter: `user_id=eq.${user.id}` }, () => { fetchSessions(); fetchPast(); fetchPkg(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'session_ledger', filter: `user_id=eq.${user.id}` }, () => { fetchPast(); fetchPkg(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'client_packages', filter: `user_id=eq.${user.id}` }, fetchPkg)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'nutrition_logs', filter: `user_id=eq.${user.id}` }, fetchTodayKcal)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'food_photos', filter: `user_id=eq.${user.id}` }, fetchTodayKcal)
      .subscribe();



    return () => { supabase.removeChannel(channel); };
  }, [user, fetchSessions]);

  // Re-check tests after the test window closes so the banner hides once Test #1 is done
  useEffect(() => {
    if (!user || testsReload === 0) return;
    supabase.from('test_results').select('overall_percentage, created_at, test_type').eq('user_id', user.id)
      .order('created_at', { ascending: true }).limit(20)
      .then(({ data }) => setTestResults((data || []) as any));
  }, [testsReload, user]);

  // ─── Today's nutrition totals (refetch on modal close / realtime / tab focus) ───
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Nicosia' });
      const { data } = await supabase
        .from('nutrition_logs').select('ai_analysis, manual_entries, ai_score, trainer_override_score, water_ml, coffee_cups, tea_cups, alcohol_ml')
        .eq('user_id', user.id).eq('log_date', today).maybeSingle();
      if (cancelled) return;
      const totals = computeNutritionTotals(data);
      setTodayKcal(totals.calories);
      setTodayMacros({ protein: Math.round(totals.protein), carbs: Math.round(totals.carbs), fat: Math.round(totals.fat), fiber: Math.round(totals.fiber) });
      const sc = (data as any)?.trainer_override_score ?? (data as any)?.ai_score ?? null;
      setTodayScore(sc == null ? null : Number(sc));
      setNutritionLoaded(true);
    })();
    return () => { cancelled = true; };
  }, [user, nutritionRefresh, nutritionOpen]);

  // Refresh when app returns to foreground
  useEffect(() => {
    const onFocus = () => setNutritionRefresh((n) => n + 1);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, []);

  // ─── Avatar upload ───
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: lang === 'en' ? 'File too large (max 5MB)' : 'Файл слишком большой (макс. 5МБ)', variant: 'destructive' });
      return;
    }
    setUploadingAvatar(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `${user.id}/avatar.${ext}`;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(path, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path);
      const urlWithBust = `${publicUrl}?t=${Date.now()}`;
      await supabase.from('profiles').update({ avatar_url: urlWithBust }).eq('user_id', user.id);
      setAvatarUrl(urlWithBust);
      await refreshProfile();
      toast({ title: lang === 'en' ? 'Photo updated!' : 'Фото обновлено!' });
    } catch (e: any) {
      toast({ title: lang === 'en' ? 'Upload failed' : 'Ошибка загрузки', description: e.message, variant: 'destructive' });
    }
    setUploadingAvatar(false);
  };

  // ─── Cancel session ───
  const canCancel = (s: ScheduledSession) => {
    if (s.is_deducted) return false;
    if (s.is_recurring) return true;
    if (!s.session_time) return true;
    // Unlimited members are not bound by the 24-hour rule: any time before the start, no penalty.
    if (findUnlimitedFor(memberships, s.session_date)) return hoursUntilCyprus(s.session_date, s.session_time) > 0;
    return hoursUntilCyprus(s.session_date, s.session_time) > 24;
  };

  const handleCancel = async (session: ScheduledSession) => {
    if (!canCancel(session)) {
      toast({ title: lang === 'en' ? 'Cannot cancel' : 'Отмена невозможна', description: lang === 'en' ? 'Sessions can only be cancelled 24h+ in advance.' : 'Отмена возможна только за 24 часа до тренировки.', variant: 'destructive' });
      return;
    }
    setCancellingId(session.id);
    try {
      const { data, error } = await supabase.functions.invoke('book-session', { body: { action: 'cancel', session_id: session.id } });
      if (error || data?.error) {
        toast({ title: lang === 'en' ? 'Error' : 'Ошибка', description: data?.error || error?.message, variant: 'destructive' });
      } else {
        setSessions(prev => prev.filter(s => s.id !== session.id));
        toast({ title: lang === 'en' ? 'Session cancelled — balance restored' : 'Тренировка отменена — занятие возвращено' });
      }
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    }
    setCancellingId(null);
  };

  const getInitials = () => {
    const name = profile?.full_name || '';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase() || '?';
  };

  // Weight sparkline data + trend
  const weightSparkData = useMemo(() => {
    const sorted = [...measurements].filter(m => m.weight_kg).sort((a, b) => new Date(a.measured_at).getTime() - new Date(b.measured_at).getTime());
    return sorted.map(m => Number(m.weight_kg));
  }, [measurements]);

  const weightTrend = useMemo(() => {
    if (weightSparkData.length < 2) return null;
    const first = weightSparkData[0];
    const last = weightSparkData[weightSparkData.length - 1];
    const diff = last - first;
    return { current: last, diff: Math.round(diff * 10) / 10 };
  }, [weightSparkData]);

  // 30-day weight delta + per-metric series for the body panel
  const bodyPanel = useMemo(() => {
    const sorted = [...measurements].sort((a, b) => new Date(a.measured_at).getTime() - new Date(b.measured_at).getTime());
    const series = (key: string) => sorted.map(m => Number(m[key])).filter(v => Number.isFinite(v) && v > 0);
    const cutoff = Date.now() - 30 * 86400000;
    const w30 = sorted.filter(m => m.weight_kg && new Date(m.measured_at).getTime() >= cutoff).map(m => Number(m.weight_kg));
    const weight30 = w30.length >= 2 ? Math.round((w30[w30.length - 1] - w30[0]) * 10) / 10 : null;
    const metrics = [
      { key: 'waist_cm', en: 'Waist', ru: 'Талия', good: 'down' as const },
      { key: 'chest_cm', en: 'Chest', ru: 'Грудь', good: 'up' as const },
      { key: 'left_arm_cm', en: 'Arm', ru: 'Рука', good: 'up' as const },
      { key: 'hips_cm', en: 'Hips', ru: 'Бёдра', good: 'down' as const },
    ].map(m => {
      const s = series(m.key);
      const last = s.length ? s[s.length - 1] : null;
      const diff = s.length >= 2 ? Math.round((s[s.length - 1] - s[0]) * 10) / 10 : 0;
      return { ...m, last, diff, series: s };
    });
    return { weight30, metrics };
  }, [measurements]);


  // Test sparkline data
  const testSparkData = useMemo(() => testResults.map(t => t.overall_percentage), [testResults]);
  const lastTestPct = testSparkData.length > 0 ? testSparkData[testSparkData.length - 1] : null;

  // Sessions completed this month
  const monthSessionsCount = useMemo(() => {
    const now = new Date();
    const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return pastSessions.filter(s => s.session_date?.startsWith(monthStr)).length;
  }, [pastSessions]);

  // Current week strip (Mon → Sun, Cyprus time) with completed-session marks
  const weekStrip = useMemo(() => {
    const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Nicosia' });
    const base = new Date(todayStr + 'T12:00:00');
    const dow = (base.getDay() + 6) % 7; // 0 = Monday
    const monday = new Date(base);
    monday.setDate(base.getDate() - dow);
    const done = new Set(pastSessions.map(s => s.session_date));
    const letters = lang === 'en' ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['П', 'В', 'С', 'Ч', 'П', 'С', 'В'];
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const key = d.toLocaleDateString('en-CA');
      return { key, letter: letters[i], isToday: key === todayStr, done: done.has(key) };
    });
  }, [pastSessions, lang]);

  const weekSessionsCount = useMemo(() => weekStrip.filter(d => d.done).length, [weekStrip]);


  // Nutrition progress
  const kcalPct = calorieGoal && calorieGoal > 0 ? Math.min(Math.round((todayKcal / calorieGoal) * 100), 100) : 0;
  const kcalOver = calorieGoal != null && todayKcal > calorieGoal;

  // ─── Agenda (Limassol clock, refreshed every minute) ───
  const [nowTick, setNowTick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setNowTick(n => n + 1), 60000);
    return () => window.clearInterval(t);
  }, []);
  const now = useMemo(() => cyprusNow(), [nowTick, sessions]);
  const agenda = useMemo(() => buildAgenda(sessions, now), [sessions, now]);

  if (!user) return null;

  const en = lang === 'en';
  const locale = en ? 'en-US' : 'ru-RU';
  const label = 'text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground';
  const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
  const rowBtn = 'w-full min-h-12 flex items-center gap-3 text-left text-foreground hover:bg-secondary transition-colors';
  const num = (v: number) => v.toLocaleString(locale, { maximumFractionDigits: 1 });
  const fmtDate = (date: string, opts: Intl.DateTimeFormatOptions) => new Date(date + 'T12:00:00').toLocaleDateString(locale, opts);
  const kcalUnit = en ? 'kcal' : 'ккал';
  const todayLabel = fmtDate(now.date, { weekday: 'short', day: 'numeric', month: 'long' });

  const next = agenda.find(a => a.date) ?? null;
  const later = agenda.filter(a => a !== next);
  const nextIn = next?.date ? daysBetween(now.date, next.date) : null;

  const remaining = pkg ? pkg.total_sessions - pkg.used_sessions : 0;
  const total = pkg?.total_sessions || 0;
  const pct = total > 0 ? Math.round((remaining / total) * 100) : 0;
  const pkgState = packageStatus(pkg);
  const daysLeft = packageDaysLeft(pkg);
  const expiryLabel = pkg?.expires_at
    ? new Date(pkg.expires_at).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Nicosia' })
    : '';
  const membership = pickDisplayMembership(memberships, now.date);
  const membershipState = membership ? unlimitedState(membership, now.date) : null;
  const membershipPeriod = unlimitedPeriod(membership);
  const membershipDaysLeft = membership ? unlimitedDaysLeft(membership, now.date) : 0;
  // An ended membership stays visible only while no session package has taken over.
  const showMembership = !!membership && (membershipState !== 'expired' || pkgState !== 'active');
  const currentWeight = weightTrend ? weightTrend.current : (weightSparkData[0] ?? null);

  const openAchievements = () => {
    setShowAchievements(true);
    try { localStorage.setItem('tier_badge_seen', '1'); } catch {}
    setBadgeHint(false);
  };

  const formatSessionDate = (s: ScheduledSession) => {
    if (s.is_recurring) {
      const day = s.recurrence_day != null ? ` ${dayNames[s.recurrence_day]}` : '';
      return `${en ? 'Weekly' : 'Каждую неделю'}${day}${s.recurrence_time ? ` · ${s.recurrence_time.slice(0, 5)}` : ''}`;
    }
    return `${fmtDate(s.session_date, { weekday: 'short', day: 'numeric', month: 'short' })}${s.session_time ? ` · ${s.session_time.slice(0, 5)}` : ''}`;
  };

  const macroCells = (() => {
    const g = en ? 'g' : 'г';
    const fmt = (val: number, target: number) => {
      if (!nutritionLoaded) return '—';
      if (!target) return `${val} ${g}`;
      return macroUnit === 'pct' ? `${Math.round((val / target) * 100)}%` : `${val} / ${target} ${g}`;
    };
    const cell = (l: string, val: number, target: number, canBeOver: boolean) => ({
      l, v: fmt(val, target), pct: target ? (val / target) * 100 : 0, over: canBeOver && !!target && val > target,
    });
    return [
      cell(en ? 'Protein' : 'Белки', todayMacros.protein, nutritionTargets.protein, true),
      cell(en ? 'Carbs' : 'Углеводы', todayMacros.carbs, nutritionTargets.carbs, true),
      cell(en ? 'Fat' : 'Жиры', todayMacros.fat, nutritionTargets.fat, true),
      // Fiber: target is a floor, not a cap — going over is good, so never flagged red.
      cell(en ? 'Fiber' : 'Клетчатка', todayMacros.fiber, FIBER_GOAL_G, false),
    ];
  })();

  // Cancel control shared by the next workout and the later list: one tap asks, the second confirms.
  const cancelControl = (s: ScheduledSession) => {
    if (!canCancel(s)) {
      return (
        <p className="text-xs text-muted-foreground">
          {en ? 'Less than 24 h left — cancellation is closed' : 'Меньше 24 ч до начала — отмена недоступна'}
        </p>
      );
    }
    if (confirmCancelId === s.id) {
      return (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={en ? 'Confirm cancellation' : 'Подтверждение отмены'}>
          <span className="text-xs font-semibold text-foreground mr-auto">{en ? 'Cancel this booking?' : 'Отменить эту запись?'}</span>
          <button
            type="button"
            onClick={() => setConfirmCancelId(null)}
            className={`min-h-11 px-4 border border-border text-xs font-bold text-foreground hover:border-foreground ${focusRing}`}
          >
            {en ? 'No' : 'Нет'}
          </button>
          <button
            type="button"
            onClick={() => { setConfirmCancelId(null); handleCancel(s); }}
            disabled={cancellingId === s.id}
            className={`min-h-11 px-4 bg-destructive text-destructive-foreground text-xs font-bold ${focusRing}`}
          >
            {en ? 'Yes, cancel' : 'Да, отменить'}
          </button>
        </div>
      );
    }
    return (
      <button
        type="button"
        onClick={() => setConfirmCancelId(s.id)}
        disabled={cancellingId === s.id}
        className={`inline-flex items-center gap-1.5 min-h-11 -ml-1 px-1 text-xs font-semibold text-muted-foreground underline underline-offset-4 hover:text-destructive ${focusRing}`}
      >
        {cancellingId === s.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden /> : <XCircle className="w-3.5 h-3.5" aria-hidden />}
        {en ? 'Cancel booking' : 'Отменить запись'}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-background pb-32" data-testid="client-dashboard">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-5 lg:px-8">
        {/* ═══════════ Profile ═══════════ */}
        <header className="flex items-center gap-3 pt-3 pb-3 lg:pt-6">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              aria-label={en ? 'Change photo' : 'Сменить фото'}
              className={`relative block w-12 h-12 rounded-full overflow-hidden border border-foreground ${focusRing}`}
            >
              {avatarUrl ? (
                <StoredAvatarImg url={avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="w-full h-full bg-primary flex items-center justify-center text-primary-foreground font-extrabold text-sm">{getInitials()}</span>
              )}
              <span className="absolute inset-x-0 bottom-0 h-4 bg-scrim/60 flex items-center justify-center" aria-hidden>
                {uploadingAvatar ? <Loader2 className="w-2.5 h-2.5 text-background animate-spin" /> : <Camera className="w-2.5 h-2.5 text-background" />}
              </span>
            </button>
            <AvatarTierBadge
              tier={tier}
              size={22}
              onClick={openAchievements}
              hint={badgeHint}
            />
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
          </div>
          <div className="flex-1 min-w-0">
            <p className={`${label} truncate`}>{todayLabel}</p>
            <h2 className="font-heading text-foreground text-xl leading-tight truncate mt-0.5">
              {en
                ? `Hello, ${profile?.full_name?.split(' ')[0] || ''}`
                : `Привет, ${localizeName(profile?.full_name?.split(' ')[0], lang)}`}
            </h2>
          </div>
          <div className="relative shrink-0">
            <HintDot
              id="client_settings"
              en="Settings, tests & password live here"
              ru="Настройки, тесты и пароль — здесь"
              className="-top-1 -right-1"
              side="left"
              delay={1200}
            />
            <button
              type="button"
              onClick={() => { markHintSeen('client_settings'); setSettingsOpen(true); }}
              aria-label={en ? 'Settings' : 'Настройки'}
              className={`w-11 h-11 border border-border flex items-center justify-center text-foreground hover:border-foreground transition-colors ${focusRing}`}
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="lg:grid lg:grid-cols-12 lg:gap-x-12 lg:items-start">
          {/* ═══════════ Agenda: next workout, balance, booking ═══════════ */}
          <section aria-label={en ? 'Training agenda' : 'План тренировок'} className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="border-t-2 border-foreground pt-3" data-testid="next-workout">
              <div className="flex items-baseline justify-between gap-3">
                <p className={label}>{en ? 'Next workout' : 'Следующая тренировка'}</p>
                {next?.date && (
                  <p className={`text-[11px] font-bold uppercase tracking-[0.14em] ${next.inProgress || nextIn === 0 ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {next.inProgress
                      ? (en ? 'In progress' : 'Идёт сейчас')
                      : nextIn === 0 ? (en ? 'Today' : 'Сегодня')
                      : nextIn === 1 ? (en ? 'Tomorrow' : 'Завтра')
                      : en ? `In ${nextIn} days` : `Через ${nextIn} ${pluralRu(nextIn ?? 0, ['день', 'дня', 'дней'])}`}
                  </p>
                )}
              </div>

              {!sessionsLoaded ? (
                <div className="mt-3 space-y-2" aria-busy="true" aria-label={en ? 'Loading' : 'Загрузка'}>
                  <div className="h-4 w-24 bg-muted animate-pulse" />
                  <div className="h-10 w-3/4 bg-muted animate-pulse" />
                </div>
              ) : next?.date ? (
                <div className="mt-2">
                  <p className="text-sm font-semibold text-foreground capitalize">{fmtDate(next.date, { weekday: 'long' })}</p>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <p className="font-heading text-[34px] sm:text-[40px] leading-[1.05] text-foreground">
                      {fmtDate(next.date, { day: 'numeric', month: 'long' })}
                    </p>
                    {next.time && (
                      <p className="font-heading text-[34px] sm:text-[40px] leading-[1.05] text-foreground tabular-nums">{next.time}</p>
                    )}
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {next.recurring && (
                      <span className="inline-flex items-center gap-1.5">
                        <RotateCw className="w-3.5 h-3.5" aria-hidden />
                        {en ? 'Weekly' : 'Каждую неделю'}
                      </span>
                    )}
                    <span>{en ? 'Limassol time' : 'Время Лимассола'}</span>
                    <LocalTimeLine date={next.date} time={next.time} showHint />
                  </div>
                  <div className="mt-2">{cancelControl(next.row)}</div>
                </div>
              ) : (
                <div className="mt-2" data-testid="next-workout-empty">
                  <p className="font-heading text-2xl leading-tight text-foreground">
                    {en ? 'Nothing booked yet' : 'Записей пока нет'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {en ? 'Pick a free time and it will appear here.' : 'Выберите свободное время — запись появится здесь.'}
                  </p>
                </div>
              )}
            </div>

            {/* Unlimited membership — a period with dates, never a number of sessions */}
            {pkgLoaded && showMembership && membership && (
              <div className="mt-4 border-t border-foreground py-3" data-testid="membership" data-state={membershipState}>
                <div className="flex items-center justify-between gap-3">
                  <p className={`${label} truncate`}>{en ? 'Membership' : 'Абонемент'} · Unlimited Personal Training</p>
                  <span className="shrink-0 border border-current px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em]">
                    {membershipState === 'active' ? (en ? 'Active' : 'Активен')
                      : membershipState === 'pending' ? (en ? 'Not activated' : 'Не активирован')
                        : (en ? 'Ended' : 'Завершён')}
                  </span>
                </div>
                {membershipState === 'pending' ? (
                  <p className="mt-2 text-sm text-foreground">
                    {en
                      ? 'Waiting for the trainer to activate it. The 30 days start on the activation day.'
                      : 'Ждёт активации тренером. 30 дней начнутся в день активации.'}
                  </p>
                ) : membershipPeriod && (
                  <>
                    <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                      <p className="flex items-baseline gap-1.5">
                        <span className={`font-heading text-[28px] leading-none tabular-nums ${membershipState === 'expired' ? 'text-destructive' : 'text-foreground'}`}>{membershipDaysLeft}</span>
                        <span className="text-sm text-muted-foreground">
                          {en
                            ? `day${membershipDaysLeft !== 1 ? 's' : ''} left of 30`
                            : `${pluralRu(membershipDaysLeft, ['день', 'дня', 'дней'])} из 30 ${pluralRu(membershipDaysLeft, ['остался', 'осталось', 'осталось'])}`}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {fmtDate(membershipPeriod.firstDay, { day: 'numeric', month: 'short', year: 'numeric' })} – {fmtDate(membershipPeriod.lastDay, { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>
                    <div className="mt-2 h-[3px] bg-border" aria-hidden>
                      <div className={`h-full ${membershipState === 'expired' ? 'bg-destructive' : 'bg-foreground'}`} style={{ width: `${Math.round((membershipDaysLeft / 30) * 100)}%` }} />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {membershipState === 'active'
                        ? (en
                          ? 'Stop counting workouts: book as often as the schedule allows. Nothing is deducted, and cancelling or missing a session costs nothing.'
                          : 'Перестаньте считать тренировки: записывайтесь так часто, как позволяет расписание. Ничего не списывается, отмена и пропуск — без штрафов.')
                        : (en
                          ? 'The membership has ended. New bookings are no longer covered by it.'
                          : 'Абонемент закончился. Новые записи им больше не покрываются.')}
                    </p>
                  </>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  {en
                    ? 'Renewal is manual: pay for a new 30 days and the trainer activates them. No automatic charges.'
                    : 'Продление — вручную: оплатите новые 30 дней, и тренер их активирует. Автосписаний нет.'}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate('pricing')}
                      data-testid="membership-renew"
                      className={`min-h-11 flex-1 px-3 text-xs font-bold transition-colors ${
                        membershipState === 'expired' || (membershipState === 'active' && membershipDaysLeft <= 7)
                          ? 'bg-foreground text-background'
                          : 'border border-foreground text-foreground hover:bg-foreground hover:text-background'
                      } ${focusRing}`}
                    >
                      {en ? 'Renew membership' : 'Продлить абонемент'}
                    </button>
                  )}
                  {!pkg && pastSessions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setHistoryOpen(true)}
                      className={`min-h-11 flex-1 px-3 border border-border text-xs font-bold text-foreground hover:border-foreground transition-colors ${focusRing}`}
                    >
                      {en ? `Session history (${pastSessions.length})` : `История тренировок (${pastSessions.length})`}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Balance */}
            <div className="relative mt-4 border-t border-border" data-testid="balance">
              {!pkgLoaded ? (
                <div className="py-3 space-y-2" aria-busy="true">
                  <div className="h-3 w-28 bg-muted animate-pulse" />
                  <div className="h-7 w-40 bg-muted animate-pulse" />
                </div>
              ) : pkg ? (
                <>
                  <HintDot
                    id="balance_history"
                    en="Tap to see history & top up"
                    ru="Нажмите — история и продление"
                    className="top-3 right-10"
                    side="left"
                    delay={1400}
                  />
                  <button
                    type="button"
                    aria-expanded={balanceExpanded}
                    onClick={() => { markHintSeen('balance_history'); setBalanceExpanded(v => !v); }}
                    className={`w-full text-left py-3 ${focusRing}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className={`${label} truncate`}>{en ? 'Balance' : 'Остаток'} · {pkg.package_name}</p>
                      <ChevronDown className={`w-4 h-4 shrink-0 text-muted-foreground transition-transform ${balanceExpanded ? 'rotate-180' : ''}`} aria-hidden />
                    </div>
                    <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                      <p className="flex items-baseline gap-1.5">
                        <span className={`font-heading text-[28px] leading-none tabular-nums ${pkgState === 'exhausted' ? 'text-destructive' : 'text-foreground'}`}>{Math.max(remaining, 0)}</span>
                        <span className="text-sm text-muted-foreground tabular-nums">
                          / {total} {en ? 'sessions' : pluralRu(total, ['занятие', 'занятия', 'занятий'])}
                        </span>
                      </p>
                      {pkg.expires_at && daysLeft != null && (
                        <p className={`text-xs tabular-nums ${daysLeft <= 0 ? 'text-destructive font-semibold' : 'text-muted-foreground'}`}>
                          {daysLeft <= 0
                            ? `${en ? 'Expired' : 'Срок истёк'} ${expiryLabel}`
                            : en
                              ? `until ${expiryLabel} · ${daysLeft} day${daysLeft !== 1 ? 's' : ''} left`
                              : `до ${expiryLabel} · ${pluralRu(daysLeft, ['остался', 'осталось', 'осталось'])} ${daysLeft} ${pluralRu(daysLeft, ['день', 'дня', 'дней'])}`}
                        </p>
                      )}
                    </div>
                    <div className="mt-2 h-[3px] bg-border" aria-hidden>
                      <div className={`h-full ${pkgState === 'exhausted' ? 'bg-destructive' : 'bg-foreground'}`} style={{ width: `${Math.min(Math.max(pct, 0), 100)}%` }} />
                    </div>
                    {pkgState === 'exhausted' && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-destructive">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden />
                        {en ? 'Package exhausted — buy more sessions' : 'Пакет исчерпан — докупите тренировки'}
                      </p>
                    )}
                    {pkgState === 'expired' && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-destructive">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden />
                        {en ? 'The package term has ended' : 'Срок действия пакета истёк'}
                      </p>
                    )}
                    {pkgState === 'inactive' && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <Info className="w-3.5 h-3.5 shrink-0" aria-hidden />
                        {en ? 'This package is not active' : 'Этот пакет сейчас не активен'}
                      </p>
                    )}
                  </button>

                  <AnimatePresence initial={false}>
                    {balanceExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                        className="overflow-hidden"
                      >
                        <div className="pb-4">
                          <p className={`${label} mb-1`}>{en ? 'Recent sessions' : 'История тренировок'}</p>
                          {pastSessions.length === 0 ? (
                            <p className="text-xs text-muted-foreground py-2">
                              {en ? 'No completed sessions yet' : 'Пока нет завершённых тренировок'}
                            </p>
                          ) : (
                            <>
                              <ul className="divide-y divide-border border-y border-border">
                                {pastSessions.slice(0, 5).map(s => (
                                  <li key={s.id} className="flex items-center gap-2 py-2 text-sm text-foreground">
                                    <Check className="w-3.5 h-3.5 text-success shrink-0" aria-hidden />
                                    <span className="flex-1 tabular-nums">
                                      {fmtDate(s.session_date, { day: 'numeric', month: 'short', weekday: 'short' })}
                                      {s.session_time ? ` · ${s.session_time.slice(0, 5)}` : ''}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                              <button
                                type="button"
                                onClick={() => setHistoryOpen(true)}
                                className={`mt-2 w-full min-h-11 border border-border text-xs font-bold text-foreground hover:border-foreground transition-colors ${focusRing}`}
                              >
                                {en ? `Show all history (${pastSessions.length})` : `Показать всю историю (${pastSessions.length})`}
                              </button>
                            </>
                          )}
                          {onNavigate && (
                            <button
                              type="button"
                              onClick={() => onNavigate('pricing')}
                              className={`mt-2 w-full min-h-11 flex items-center justify-center gap-2 text-xs font-bold transition-colors ${
                                pkgState === 'exhausted' || pkgState === 'expired'
                                  ? 'bg-foreground text-background'
                                  : 'border border-foreground text-foreground hover:bg-foreground hover:text-background'
                              } ${focusRing}`}
                            >
                              <ShoppingCart className="w-3.5 h-3.5" aria-hidden />
                              {en ? 'Buy more sessions' : 'Докупить тренировки'}
                            </button>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              ) : showMembership ? null : (
                <div className="py-3 flex items-center justify-between gap-3" data-testid="balance-none">
                  <div className="min-w-0">
                    <p className={label}>{en ? 'Balance' : 'Остаток'}</p>
                    <p className="text-sm font-semibold text-foreground mt-0.5">{en ? 'No package yet' : 'Пакета пока нет'}</p>
                  </div>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate('pricing')}
                      className={`shrink-0 min-h-11 px-3 border border-foreground text-xs font-bold text-foreground hover:bg-foreground hover:text-background transition-colors ${focusRing}`}
                    >
                      {en ? 'See prices' : 'Посмотреть цены'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Booking */}
            <button
              type="button"
              onClick={() => { setBookingStep('date'); setBookingOpen(true); }}
              className={`w-full min-h-[52px] bg-primary text-primary-foreground flex items-center justify-center gap-2.5 px-6 text-base font-bold ${focusRing}`}
            >
              <CalendarDays className="w-5 h-5" aria-hidden />
              {en ? 'Book a Session' : 'Забронировать занятие'}
            </button>

            {/* Later bookings */}
            {later.length > 0 && (
              <div className="mt-3 border-b border-border" data-testid="later-bookings">
                <button
                  type="button"
                  aria-expanded={showAllSessions}
                  onClick={() => setShowAllSessions(prev => !prev)}
                  className={`w-full min-h-11 flex items-center justify-between gap-3 text-left ${focusRing}`}
                >
                  <span className={label}>
                    {en ? `Later bookings · ${later.length}` : `Дальнейшие записи · ${later.length}`}
                  </span>
                  <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${showAllSessions ? 'rotate-180' : ''}`} aria-hidden />
                </button>
                {showAllSessions && (
                  <ul className="divide-y divide-border border-t border-border">
                    {later.map(item => (
                      <li key={item.row.id} className="py-2.5">
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="text-sm font-semibold text-foreground">
                            {item.date
                              ? <span className="capitalize">{fmtDate(item.date, { weekday: 'short', day: 'numeric', month: 'long' })}</span>
                              : formatSessionDate(item.row)}
                          </p>
                          {item.date && item.time && <p className="font-heading text-lg leading-none tabular-nums text-foreground">{item.time}</p>}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          {item.recurring && item.date && (
                            <span className="inline-flex items-center gap-1.5"><RotateCw className="w-3 h-3" aria-hidden />{en ? 'Weekly' : 'Каждую неделю'}</span>
                          )}
                          {item.date && <LocalTimeLine date={item.date} time={item.time} />}
                        </div>
                        <div className="mt-1">{cancelControl(item.row)}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          {/* ═══════════ Today: reminders, nutrition, body ═══════════ */}
          <div className="mt-6 lg:mt-0 lg:col-span-7 space-y-6">
            {!forceClientView && !isTrainer && profile && !hasRealEmail(profile.email) && (
              <AddEmailCard onSaved={() => refreshProfile?.()} />
            )}

            {/* Test #1 (baseline not yet taken) */}
            {(() => {
              const hasBaseline = testResults.some(t => t.test_type === 'baseline' || !t.test_type);
              if (!testsLoaded || hasBaseline) return null;
              return (
                <div className="border border-foreground p-4 flex items-start gap-3">
                  <ClipboardCheck className="w-5 h-5 text-foreground shrink-0 mt-0.5" aria-hidden />
                  <div className="flex-1 min-w-0">
                    <p className={label}>{en ? 'Test #1 · Baseline' : 'Тест №1 · Старт'}</p>
                    <p className="text-sm font-bold text-foreground mt-1">
                      {en ? 'Take the baseline test to set your starting point' : 'Пройдите стартовый тест, чтобы зафиксировать точку отсчёта'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{en ? '16 questions · 3 minutes' : '16 вопросов · 3 минуты'}</p>
                    <button
                      type="button"
                      onClick={() => { setTestsInitial('baseline'); setTestsOpen(true); }}
                      className={`mt-3 inline-flex items-center gap-1.5 min-h-11 px-4 bg-primary text-primary-foreground font-bold text-xs ${focusRing}`}
                    >
                      {en ? 'Take Test #1' : 'Пройти тест №1'}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Test #2 (60+ days, no progress test yet) */}
            {(() => {
              const createdAt = user?.created_at ? new Date(user.created_at) : null;
              const daysSinceSignup = createdAt ? (Date.now() - createdAt.getTime()) / 86400000 : 0;
              const hasProgress2m = testResults.some(t => t.test_type === 'progress_2m');
              const hasBaseline = testResults.some(t => t.test_type === 'baseline' || !t.test_type);
              const dismissed = typeof window !== 'undefined' && localStorage.getItem('test2_banner_dismissed') === '1';
              if (!hasBaseline || daysSinceSignup < 60 || hasProgress2m || dismissed) return null;
              return (
                <div className="border border-foreground p-4 flex items-start gap-3">
                  <ClipboardCheck className="w-5 h-5 text-foreground shrink-0 mt-0.5" aria-hidden />
                  <div className="flex-1 min-w-0">
                    <p className={label}>{en ? 'Test #2 · Progress check' : 'Тест №2 · Проверка прогресса'}</p>
                    <p className="text-sm font-bold text-foreground mt-1">
                      {en ? 'Time to measure your 2-month results' : 'Пора измерить результаты за 2 месяца'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{en ? '10 questions · 2 minutes' : '10 вопросов · 2 минуты'}</p>
                    <button
                      type="button"
                      onClick={() => { setTestsInitial('progress_2m'); setTestsOpen(true); }}
                      className={`mt-3 inline-flex items-center gap-1.5 min-h-11 px-4 bg-primary text-primary-foreground font-bold text-xs ${focusRing}`}
                    >
                      {en ? 'Take Test #2' : 'Пройти тест №2'}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => { localStorage.setItem('test2_banner_dismissed', '1'); setTestResults(t => [...t]); }}
                    aria-label={en ? 'Dismiss' : 'Скрыть'}
                    className={`shrink-0 -mt-2 -mr-2 w-11 h-11 flex items-center justify-center text-muted-foreground hover:text-foreground ${focusRing}`}
                  >
                    <X className="w-4 h-4" aria-hidden />
                  </button>
                </div>
              );
            })()}

            {/* ═════ Nutrition today ═════ */}
            <section className="border-t border-foreground pt-3" data-testid="nutrition-today" aria-label={en ? 'Nutrition today' : 'Питание сегодня'}>
              <button
                type="button"
                onClick={() => setNutritionOpen(true)}
                className={`w-full text-left ${focusRing}`}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className={label}>{en ? 'Nutrition today' : 'Питание сегодня'}</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
                    {en ? 'Diary' : 'Дневник'}<ChevronRight className="w-3.5 h-3.5" aria-hidden />
                  </span>
                </span>
                <span className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="flex items-baseline gap-1.5">
                    <span className={`font-heading text-[34px] leading-none tabular-nums ${kcalOver ? 'text-destructive' : 'text-foreground'}`}>
                      {nutritionLoaded ? num(todayKcal) : '—'}
                    </span>
                    <span className="text-sm text-muted-foreground tabular-nums">
                      {calorieGoal ? `/ ${num(calorieGoal)} ${kcalUnit}` : kcalUnit}
                    </span>
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {todayScore != null && (
                      <span className="text-foreground font-semibold">
                        {en ? 'Score' : 'Оценка'} {todayScore >= 90 ? 'A' : todayScore >= 75 ? 'B' : todayScore >= 60 ? 'C' : 'D'} · {todayScore}
                      </span>
                    )}
                  </span>
                </span>
                {calorieGoal ? (
                  <>
                    <span className="mt-2 block h-[3px] bg-border" aria-hidden>
                      <span className={`block h-full ${kcalOver ? 'bg-destructive' : 'bg-foreground'}`} style={{ width: `${kcalPct}%` }} />
                    </span>
                    {nutritionLoaded && (
                      <span className={`mt-1.5 flex items-center gap-1.5 text-xs tabular-nums ${kcalOver ? 'text-destructive font-semibold' : 'text-muted-foreground'}`}>
                        {kcalOver && <AlertTriangle className="w-3.5 h-3.5" aria-hidden />}
                        {kcalOver
                          ? (en ? `${num(todayKcal - calorieGoal)} ${kcalUnit} over the goal` : `Выше цели на ${num(todayKcal - calorieGoal)} ${kcalUnit}`)
                          : (en ? `${num(calorieGoal - todayKcal)} ${kcalUnit} left` : `Осталось ${num(calorieGoal - todayKcal)} ${kcalUnit}`)}
                      </span>
                    )}
                  </>
                ) : null}
              </button>

              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 border-l border-t border-border">
                {macroCells.map(m => (
                  <button
                    key={m.l}
                    type="button"
                    onClick={() => setMacroUnit(u => (u === 'g' ? 'pct' : 'g'))}
                    aria-label={`${m.l}: ${m.v}`}
                    className={`text-left px-3 py-2.5 border-r border-b border-border min-w-0 ${focusRing}`}
                  >
                    <span className={`${label} block truncate`}>{m.l}</span>
                    <span className={`mt-0.5 block text-sm font-bold tabular-nums truncate ${m.over ? 'text-destructive' : 'text-foreground'}`}>{m.v}</span>
                    <span className="mt-1.5 block h-[2px] bg-border" aria-hidden>
                      <span className={`block h-full ${m.over ? 'bg-destructive' : 'bg-foreground'}`} style={{ width: `${Math.min(Math.max(m.pct, 0), 100)}%` }} />
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => { setNutritionAutoAdd(true); setNutritionOpen(true); }}
                className={`mt-3 w-full min-h-11 flex items-center justify-center gap-2 border border-foreground text-foreground text-sm font-bold hover:bg-foreground hover:text-background transition-colors ${focusRing}`}
              >
                <Plus className="w-4 h-4" aria-hidden />
                {en ? 'Add meal' : 'Добавить приём пищи'}
              </button>
            </section>

            {/* ═════ Body measurements ═════ */}
            <section className="border-t border-foreground pt-3" data-testid="body-measurements" aria-label={en ? 'Body Measurements' : 'Замеры тела'}>
              <button
                type="button"
                onClick={() => setMeasurementsOpen(true)}
                className={`w-full text-left ${focusRing}`}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className={label}>{en ? 'Body Measurements' : 'Замеры тела'}</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
                    {en ? 'All' : 'Все'}<ChevronRight className="w-3.5 h-3.5" aria-hidden />
                  </span>
                </span>
                <span className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="flex items-baseline gap-1.5">
                    <span className="font-heading text-[34px] leading-none tabular-nums text-foreground">
                      {currentWeight != null ? num(currentWeight) : '—'}
                    </span>
                    <span className="text-sm text-muted-foreground">{en ? 'kg' : 'кг'}</span>
                  </span>
                  {bodyPanel.weight30 != null ? (
                    <span className="inline-flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
                      {bodyPanel.weight30 < 0 ? <TrendingDown className="w-3.5 h-3.5" aria-hidden /> : bodyPanel.weight30 > 0 ? <TrendingUp className="w-3.5 h-3.5" aria-hidden /> : <Minus className="w-3.5 h-3.5" aria-hidden />}
                      <span className="text-foreground font-semibold">{bodyPanel.weight30 > 0 ? '+' : bodyPanel.weight30 < 0 ? '−' : ''}{num(Math.abs(bodyPanel.weight30))} {en ? 'kg' : 'кг'}</span>
                      {en ? 'in 30 days' : 'за 30 дней'}
                    </span>
                  ) : currentWeight == null && measurementsLoaded ? (
                    <span className="text-xs text-muted-foreground">{en ? 'No measurements yet' : 'Замеров пока нет'}</span>
                  ) : null}
                </span>
              </button>

              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 border-l border-t border-border">
                {bodyPanel.metrics.map(m => {
                  const positive = m.diff === 0 ? null : (m.good === 'down' ? m.diff < 0 : m.diff > 0);
                  const color = positive == null ? 'text-muted-foreground' : positive ? 'text-success' : 'text-caution';
                  return (
                    <div key={m.key} className="px-3 py-2.5 border-r border-b border-border min-w-0">
                      <div className="flex items-center gap-1">
                        <span className={`${label} truncate`}>{en ? m.en : m.ru}</span>
                        {m.diff !== 0 && (
                          m.diff > 0
                            ? <TrendingUp className={`w-3.5 h-3.5 ml-auto shrink-0 ${color}`} aria-hidden />
                            : <TrendingDown className={`w-3.5 h-3.5 ml-auto shrink-0 ${color}`} aria-hidden />
                        )}
                      </div>
                      <div className="mt-0.5 text-sm font-bold tabular-nums text-foreground truncate">
                        {m.last != null ? <>{num(m.last)} <span className="font-normal text-muted-foreground">{en ? 'cm' : 'см'}</span></> : '—'}
                      </div>
                      <div className="mt-1.5 h-[14px] flex items-center overflow-hidden">
                        {m.series.length >= 2
                          ? <Sparkline data={m.series} color={positive === false ? 'hsl(var(--caution))' : positive ? 'hsl(var(--success))' : 'hsl(var(--foreground))'} height={14} width={72} />
                          : <div className="h-px w-full bg-border" />}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setMeasurementsOpen(true)}
                className={`mt-3 w-full min-h-11 flex items-center justify-center gap-2 border border-foreground text-foreground text-sm font-bold hover:bg-foreground hover:text-background transition-colors ${focusRing}`}
              >
                <Plus className="w-4 h-4" aria-hidden />
                {en ? 'Add measurement' : 'Добавить замер'}
              </button>
            </section>
          </div>
        </div>

        {/* ═══════════ Secondary: week, everything else ═══════════ */}
        <div className="mt-8 lg:mt-12 lg:grid lg:grid-cols-12 lg:gap-x-12 lg:items-start">
          <section className="lg:col-span-5 border-t border-foreground pt-3" data-testid="week-strip" aria-label={en ? 'This week' : 'Эта неделя'}>
            <div className="flex items-baseline justify-between gap-3">
              <p className={label}>{en ? 'This week' : 'Эта неделя'}</p>
              <p className="text-xs text-muted-foreground tabular-nums">
                <span className="text-foreground font-semibold">{weekSessionsCount}</span> {en ? 'this week' : 'на неделе'}
                {' · '}
                <span className="text-foreground font-semibold">{monthSessionsCount}</span> {en ? 'this month' : 'за месяц'}
              </p>
            </div>
            <ol className="mt-3 grid grid-cols-7 border-l border-t border-border">
              {weekStrip.map(d => (
                <li
                  key={d.key}
                  aria-label={`${d.key}${d.done ? (en ? ', trained' : ', тренировка была') : ''}${d.isToday ? (en ? ', today' : ', сегодня') : ''}`}
                  className={`flex flex-col items-center gap-1.5 py-2 border-r border-b border-border ${d.isToday ? 'bg-secondary' : ''}`}
                >
                  <span className={`text-[11px] font-bold ${d.isToday ? 'text-foreground' : 'text-muted-foreground'}`}>{d.letter}</span>
                  <span className="h-4 flex items-center justify-center">
                    {d.done
                      ? <Check className="w-4 h-4 text-foreground" strokeWidth={3} aria-hidden />
                      : <span className={`block w-1 h-1 ${d.isToday ? 'bg-foreground' : 'bg-border'}`} />}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <nav className="mt-8 lg:mt-0 lg:col-span-7 border-t border-foreground" aria-label={en ? 'More' : 'Ещё'}>
            <ul className="divide-y divide-border border-b border-border">
              <li>
                <button type="button" onClick={openAchievements} className={`${rowBtn} ${focusRing}`}>
                  <Trophy className="w-4 h-4 shrink-0" aria-hidden />
                  <span className="flex-1 text-sm font-semibold">{en ? 'Achievements' : 'Достижения'}</span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" aria-hidden />
                </button>
              </li>
              <li>
                <button type="button" onClick={() => { setTestsInitial(null); setTestsOpen(true); }} className={`${rowBtn} ${focusRing}`}>
                  <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden />
                  <span className="flex-1 text-sm font-semibold">{en ? 'Health Tests' : 'Тесты здоровья'}</span>
                  {lastTestPct != null && <span className="text-xs text-muted-foreground tabular-nums">{lastTestPct}%</span>}
                  <ChevronRight className="w-4 h-4 text-muted-foreground" aria-hidden />
                </button>
              </li>
              <li>
                <button type="button" onClick={() => setHistoryOpen(true)} className={`${rowBtn} ${focusRing}`}>
                  <History className="w-4 h-4 shrink-0" aria-hidden />
                  <span className="flex-1 text-sm font-semibold">{en ? 'Training History' : 'История тренировок'}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{pastSessions.length}</span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" aria-hidden />
                </button>
              </li>
              {onNavigate && (
                <li className="relative">
                  <HintDot
                    id="buy_sessions"
                    en="Top up your package here"
                    ru="Здесь можно докупить занятия"
                    className="top-2 right-8"
                    side="left"
                    delay={2000}
                  />
                  <button type="button" onClick={() => { markHintSeen('buy_sessions'); onNavigate('pricing'); }} className={`${rowBtn} ${focusRing}`}>
                    <ShoppingCart className="w-4 h-4 shrink-0" aria-hidden />
                    <span className="flex-1 text-sm font-semibold">{en ? 'Buy more sessions' : 'Докупить тренировки'}</span>
                    <ChevronRight className="w-4 h-4 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              )}
              <li className="flex flex-wrap items-center gap-x-1 gap-y-0 min-h-12">
                <span className="flex-1 min-w-[9rem] text-sm font-semibold text-foreground">{en ? 'Contact trainer' : 'Написать тренеру'}</span>
                <a href="https://wa.me/35795144819" target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 min-h-11 px-2 text-sm text-foreground underline underline-offset-4 ${focusRing}`}>
                  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                  WhatsApp
                </a>
                <a href="https://t.me/+35795144819" target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 min-h-11 px-2 text-sm text-foreground underline underline-offset-4 ${focusRing}`}>
                  <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
                  Telegram
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </div>

      {/* ═══════════ Sign-out confirmation ═══════════ */}
      <AnimatePresence>
        {confirmSignOut && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] bg-scrim/70 flex items-center justify-center p-4"
            onClick={() => setConfirmSignOut(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-card border border-border/50 rounded-2xl p-5 w-full max-w-xs shadow-2xl"
            >
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-9 h-9 rounded-xl bg-destructive/15 flex items-center justify-center">
                  <LogOut className="w-4 h-4 text-destructive" />
                </div>
                <p className="text-sm font-bold">
                  {lang === 'en' ? 'Sign out?' : 'Выйти из аккаунта?'}
                </p>
              </div>
              <p className="text-xs text-muted-foreground mb-4">
                {lang === 'en'
                  ? 'You will need to sign in again to access your profile.'
                  : 'Чтобы вернуться в кабинет, потребуется снова войти.'}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setConfirmSignOut(false)}
                  className="flex-1 text-xs font-semibold py-2.5 rounded-lg border border-border/50 hover:bg-secondary/40 transition-colors"
                >
                  {lang === 'en' ? 'Cancel' : 'Отмена'}
                </button>
                <button
                  onClick={async () => { setConfirmSignOut(false); await signOut(); }}
                  className="flex-1 text-xs font-bold py-2.5 rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors"
                >
                  {lang === 'en' ? 'Sign out' : 'Выйти'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══════════ Fullscreen Modules ═══════════ */}
      {measurementsOpen && (
        <BodyMeasurementsDetail
          open={measurementsOpen}
          measurements={measurements}
          lang={lang}
          userId={user.id}
          editable
          onChanged={async () => {
            const [{ data }, { data: prof }] = await Promise.all([
              supabase
                .from('body_measurements').select('*').eq('user_id', user.id)
                .order('measured_at', { ascending: false }).limit(50),
              supabase.from('profiles').select('daily_calorie_goal').eq('user_id', user.id).maybeSingle(),
            ]);
            setMeasurements(data || []);

          }}
          onClose={() => setMeasurementsOpen(false)}
        />
      )}


      <FullscreenModule
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={lang === 'en' ? 'Training History' : 'История тренировок'}
        icon={<History className="w-5 h-5 text-primary" />}
      >
        <HistoryByMonth sessions={pastSessions} lang={lang} />
        <div className="mt-6">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
            {lang === 'en' ? 'Deductions & refunds' : 'Списания и возвраты'}
          </p>
          <SessionLedgerHistory userId={user.id} lang={lang} />
        </div>

      </FullscreenModule>


      <FullscreenModule
        open={testsOpen}
        onClose={() => { setTestsOpen(false); setTestsInitial(null); setTestsReload(n => n + 1); }}
        title={lang === 'en' ? 'Health Tests' : 'Тесты здоровья'}
        icon={<ClipboardCheck className="w-5 h-5 text-primary" />}
      >
        <ClientTestHistory
          userId={user.id}
          lang={lang}
          initialTest={testsInitial}
          onAllDone={() => { setTestsOpen(false); setTestsInitial(null); setTestsReload(n => n + 1); }}
        />
      </FullscreenModule>


      <FullscreenModule
        open={nutritionOpen}
        onClose={() => { setNutritionOpen(false); setNutritionAutoAdd(false); }}
        title={lang === 'en' ? 'Nutrition Diary' : 'Дневник питания'}
        icon={<UtensilsCrossed className="w-5 h-5 text-caution" />}
      >
        <NutritionDiary key={nutritionAutoAdd ? 'add' : 'view'} lang={lang} calorieGoal={calorieGoal} autoOpenAdd={nutritionAutoAdd} />
      </FullscreenModule>

      {/* Booking Modal */}
      <BookingModal
        open={bookingOpen}
        onClose={closeBooking}
        initialStep={bookingStep}
        onBooked={() => {
          setBookingOpen(false);
          setBookingStep('date');
        }}
        forceClientView={forceClientView}
        restorePendingPayment
      />

      {/* Settings */}
      <FullscreenModule
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={lang === 'en' ? 'Settings' : 'Настройки'}
        icon={<Settings className="w-5 h-5 text-primary" />}
      >
        <ClientSettings
          userId={user.id}
          avatarUrl={avatarUrl}
          onAvatarChange={(url) => setAvatarUrl(url)}
          testsCount={testResults.length}
          lastTestPct={lastTestPct}
          onOpenTests={() => { setSettingsOpen(false); setTestsInitial(null); setTestsOpen(true); }}
          onOpenCalcInfo={() => { setSettingsOpen(false); setCalcInfoOpen(true); }}
          onSignOut={() => setConfirmSignOut(true)}
        />
      </FullscreenModule>

      {/* How we calculate calories info */}
      <FullscreenModule
        open={calcInfoOpen}
        onClose={() => setCalcInfoOpen(false)}
        title={lang === 'en' ? 'How we calculate' : 'Как мы считаем'}
        icon={<Calculator className="w-5 h-5 text-primary" />}
      >
        <NutritionCalcInfo userId={user.id} />
      </FullscreenModule>

      {/* Achievements popup (opened from the avatar medal) */}
      <FullscreenModule
        open={showAchievements}
        onClose={() => setShowAchievements(false)}
        title={lang === 'en' ? 'Achievements' : 'Достижения'}
        icon={<Trophy className="w-5 h-5 text-warning" />}
      >
        <AchievementsWidget userId={user.id} isTrainer={forceClientView} />
      </FullscreenModule>

      {/* iPhone Safari: suggest the home-screen icon so sign-in is kept */}
      {showInstallHint && (
        <FaceHint
          id="illarion_face_ios_install_v1"
          en="Tired of signing in? Tap Share ⬆️ → “Add to Home Screen” and open the app from the icon."
          ru="Не входить каждый раз: нажми «Поделиться» ⬆️ → «На экран Домой» и открывай с иконки."
          tapEn="got it"
          tapRu="понятно"
          onTap={() => {}}
          delay={1500}
          maxShows={2}
        />
      )}



    </div>
  );
};

export default ClientDashboard;
