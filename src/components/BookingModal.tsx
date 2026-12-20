import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronLeft, ChevronRight, CalendarDays, Clock, Check, Loader2, CreditCard, Package, User, Phone, Mail } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useToast } from '@/hooks/use-toast';
import { format, addMonths, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isToday, isBefore, startOfDay, isSameMonth, getDay } from 'date-fns';
import { ru, enUS } from 'date-fns/locale';
import PhoneInput from '@/components/PhoneInput';
import { trackFunnel } from '@/lib/analytics';
import { trackBookingConversion } from '@/lib/gtag';
import LocalTimeLine from './LocalTimeLine';
import AddEmailCard from './AddEmailCard';
import { hoursUntilCyprus } from '@/lib/cyprusTime';
import { shouldOfferClientEmailAfterBooking } from '@/lib/clientEmail';
import { findUnlimitedFor, isUnlimited, pickDisplayMembership, unlimitedPeriod, type MembershipLike } from '../../supabase/functions/_shared/unlimitedMembership';

interface BookingModalProps {
  open: boolean;
  onClose: () => void;
  onLoginRequest?: () => void;
  onBooked?: () => void;
  initialStep?: 'date' | 'my-sessions';
  forceClientView?: boolean;
  restorePendingPayment?: boolean;
  /** 'auto' = opened by a deep link (?book=1), not by a user click — tracked separately in the funnel */
  openSource?: 'click' | 'auto';
}

interface TimeSlot {
  time: string;
  available: boolean;
  booked?: number;
}

interface MySession {
  id: string;
  session_date: string;
  session_time: string | null;
}

type Step = 'date' | 'time' | 'guest-info' | 'payment' | 'confirm' | 'done' | 'my-sessions';

const REVOLUT_LINK = 'https://revolut.me/illarion';
const BOOKING_PAYMENT_STATE_KEY = 'booking_pending_revolut_state';
const PENDING_PAYMENT_MAX_AGE_MS = 6 * 60 * 60 * 1000;

type StoredBookingPaymentState = {
  date: string;
  time: string;
  packageId: string;
  savedAt: number;
};

const readPendingPaymentState = (): StoredBookingPaymentState | null => {
  const raw = sessionStorage.getItem(BOOKING_PAYMENT_STATE_KEY) || localStorage.getItem(BOOKING_PAYMENT_STATE_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as StoredBookingPaymentState;
    if (!parsed.savedAt || Date.now() - parsed.savedAt > PENDING_PAYMENT_MAX_AGE_MS) {
      sessionStorage.removeItem(BOOKING_PAYMENT_STATE_KEY);
      localStorage.removeItem(BOOKING_PAYMENT_STATE_KEY);
      return null;
    }
    return parsed;
  } catch {
    sessionStorage.removeItem(BOOKING_PAYMENT_STATE_KEY);
    localStorage.removeItem(BOOKING_PAYMENT_STATE_KEY);
    return null;
  }
};

const openRevolut = () => {
  // Do not use noopener in the feature string here: some browsers return null even
  // when the tab/app opens, which previously triggered a same-tab redirect and lost the app state.
  const w = window.open(REVOLUT_LINK, '_blank');
  if (w) {
    try { w.opener = null; } catch {}
    w.focus?.();
    return true;
  }
  return false;
};

const PACKAGES = [
  { id: 'consultation', sessions: 1, price: 50, label: { en: 'Consultation (1h)', ru: 'Консультация (1 час)' }, isConsultation: true },
  { id: 'single', sessions: 1, price: 100, label: { en: 'Single Session', ru: 'Разовая тренировка' } },
  { id: 'pack8', sessions: 8, price: 750, label: { en: '8 Sessions', ru: '8 занятий' } },
  { id: 'pack12', sessions: 12, price: 1030, label: { en: '12 Sessions', ru: '12 занятий' } },
  { id: 'pack20', sessions: 20, price: 1599, label: { en: '20 Sessions', ru: '20 занятий' } },
  { id: 'unlimited', sessions: 0, price: 1490, label: { en: 'Unlimited Personal Training', ru: 'Безлимит персональных тренировок' }, isUnlimited: true },
];

const BookingModal = ({ open, onClose, onLoginRequest, onBooked, initialStep, forceClientView = false, restorePendingPayment = false, openSource = 'click' }: BookingModalProps) => {
  // Funnel guards: count each modal opening once and each successful booking once,
  // so the daily report isn't inflated by re-renders or double submits.
  const openTrackedRef = useRef(false);
  const doneTrackedRef = useRef(false);
  const trackBookingDone = (bookingId?: string) => {
    if (doneTrackedRef.current) return;
    doneTrackedRef.current = true;
    trackFunnel('booking_done');
    trackBookingConversion(bookingId);
  };
  const { user, profile, isTrainer, refreshProfile, checkAccount } = useAuth();
  const { lang } = useLanguage();
  const { toast } = useToast();
  const locale = lang === 'en' ? enUS : ru;
  const trainerOverride = isTrainer && !forceClientView;
  const offerEmailAfterBooking = shouldOfferClientEmailAfterBooking({
    signedIn: !!user,
    isTrainer,
    profileLoaded: !!profile,
    email: profile?.email,
  });

  const [step, setStep] = useState<Step>('date');
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isDayOff, setIsDayOff] = useState(false);
  const [mySessions, setMySessions] = useState<MySession[]>([]);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const trainerDaysOff = [0, 6]; // weekends always off
  const [trainerBlockedDates, setTrainerBlockedDates] = useState<string[]>([]);
  const [hasActivePackage, setHasActivePackage] = useState<boolean | null>(null);
  // Unlimited memberships of the signed-in client; each one authorises only dates inside its own 30 days.
  const [memberships, setMemberships] = useState<MembershipLike[]>([]);
  const [selectedPackage, setSelectedPackage] = useState<typeof PACKAGES[0] | null>(null);
  const [paymentOpened, setPaymentOpened] = useState(false);
  const [completedPendingPayment, setCompletedPendingPayment] = useState(false);
  const [internalOpen, setInternalOpen] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const guestEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(guestEmail.trim());
  const [guestKind, setGuestKind] = useState<'consultation' | 'session'>('consultation');
  const leadSentRef = useRef(false);
  const sendGuestLead = () => {
    if (leadSentRef.current || user) return;
    if (guestPhone.replace(/\D/g, '').length < 7 || !selectedDate || !selectedTime) return;
    leadSentRef.current = true;
    trackFunnel('booking_phone');
    void supabase.functions.invoke('book-session', {
      body: {
        action: 'guestLead',
        date: format(selectedDate, 'yyyy-MM-dd'),
        time: selectedTime,
        guest_name: guestName.trim().slice(0, 80),
        guest_phone: `${guestCountryCode}${guestPhone.trim()}`.slice(0, 30),
      },
    }).catch(() => {});
  };
  const [guestCountryCode, setGuestCountryCode] = useState('+357');

  const COUNTRY_CODES = [
    { code: '+357', country: '🇨🇾', label: 'Cyprus' },
    { code: '+7', country: '🇷🇺', label: 'Russia' },
    { code: '+375', country: '🇧🇾', label: 'Belarus' },
    { code: '+380', country: '🇺🇦', label: 'Ukraine' },
    { code: '+44', country: '🇬🇧', label: 'UK' },
    { code: '+1', country: '🇺🇸', label: 'US' },
  ];

  const savePendingPaymentState = useCallback(() => {
    if (!selectedDate || !selectedTime || !selectedPackage) return;
    const payload: StoredBookingPaymentState = {
      date: format(selectedDate, 'yyyy-MM-dd'),
      time: selectedTime,
      packageId: selectedPackage.id,
      savedAt: Date.now(),
    };
    sessionStorage.setItem(BOOKING_PAYMENT_STATE_KEY, JSON.stringify(payload));
    localStorage.setItem(BOOKING_PAYMENT_STATE_KEY, JSON.stringify(payload));
  }, [selectedDate, selectedPackage, selectedTime]);

  const clearPendingPaymentState = useCallback(() => {
    sessionStorage.removeItem(BOOKING_PAYMENT_STATE_KEY);
    localStorage.removeItem(BOOKING_PAYMENT_STATE_KEY);
  }, []);

  const handleModalClose = useCallback(() => {
    clearPendingPaymentState();
    setInternalOpen(false);
    onClose();
  }, [clearPendingPaymentState, onClose]);

  // Public booking needs only the single site's blocked dates, not arbitrary trainer lookup.
  useEffect(() => {
    (async () => {
      const { data: blocked } = await supabase.rpc('get_public_blocked_dates');
      if (blocked) setTrainerBlockedDates(blocked as string[]);
    })();
  }, []);

  // Reset on open
  useEffect(() => {
    const pendingPayment = readPendingPaymentState();
    // After returning from Revolut: just clear pending state and stay on
    // the home/dashboard. Do NOT auto-open the booking modal.
    if (restorePendingPayment && pendingPayment && !open) {
      clearPendingPaymentState();
      return;
    }
    if (open) {
      const startStep = initialStep || 'date';
      doneTrackedRef.current = false;
      if (startStep !== 'my-sessions' && !openTrackedRef.current) {
        openTrackedRef.current = true;
        trackFunnel(openSource === 'auto' ? 'booking_open_auto' : 'booking_open');
      }
      setStep(startStep);
      setCurrentMonth(new Date());
      setSelectedDate(null);
      setSelectedTime(null);
      setSlots([]);
      setHasActivePackage(null);
      setSelectedPackage(null);
      setPaymentOpened(false);
      setCompletedPendingPayment(false);
      setGuestName('');
      setGuestPhone('');
      setGuestEmail('');
      if (startStep === 'my-sessions') {
        fetchMySessions();
      }
    } else {
      // Next opening counts as a new visit in the funnel
      openTrackedRef.current = false;
    }
  }, [open, initialStep, clearPendingPaymentState, restorePendingPayment, openSource]);

  const monthDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    // Pad to start on Monday
    const startDow = getDay(monthStart);
    const padStart = startDow === 0 ? 6 : startDow - 1;
    const start = new Date(monthStart);
    start.setDate(start.getDate() - padStart);
    // Pad to fill 6 rows
    const end = new Date(start);
    end.setDate(end.getDate() + 41);
    return eachDayOfInterval({ start, end: end > monthEnd ? end : monthEnd });
  }, [currentMonth]);

  const weekDays = lang === 'en'
    ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    : ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

  const fetchSlots = async (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    setLoading(true);
    setIsDayOff(false);
    try {
      const { data } = await supabase.functions.invoke('book-session', {
        body: { action: 'getSlots', date: dateStr, forceClientView },
      });
      if (data?.dayOff) {
        setIsDayOff(true);
        setSlots([]);
      } else {
        // Clients should never see partially-booked slots — any occupied slot is unavailable
        const normalizedSlots = ((data?.slots || []) as TimeSlot[]).map((slot) =>
          ({ ...slot, available: slot.available && (slot.booked ?? 0) === 0, booked: 0 })
        );
        setSlots(normalizedSlots);
      }
    } catch {
      setSlots([]);
      trackFunnel('booking_error', { reason: 'slots_load' });
    }
    setLoading(false);
  };

  const fetchMySessions = async () => {
    setLoading(true);
    try {
      const { data } = await supabase.functions.invoke('book-session', {
        body: { action: 'mySessions' },
      });
      setMySessions(data?.sessions || []);
    } catch {
      setMySessions([]);
    }
    setLoading(false);
  };

  const checkActivePackage = useCallback(async (sessionDate?: string) => {
    if (!user) return false;
    const { data } = await supabase
      .from('client_packages')
      .select('id, total_sessions, used_sessions, expires_at, package_type, activated_at, is_active, created_at')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .order('created_at', { ascending: true });
    const rows = (data || []) as any[];
    const unlimited = rows.filter(isUnlimited);
    setMemberships(unlimited);
    // Check if any active package has remaining sessions AND is not expired
    const now = new Date();
    const hasRemaining = rows.some(p =>
      !isUnlimited(p) &&
      p.used_sessions < p.total_sessions && 
      (!p.expires_at || new Date(p.expires_at) > now)
    );
    // An Unlimited membership counts only for a session date inside its period.
    const covered = !!sessionDate && !!findUnlimitedFor(unlimited, sessionDate);
    setHasActivePackage(hasRemaining || covered);
    return hasRemaining || covered;
  }, [user]);

  useEffect(() => {
    if (open && user?.id) void checkActivePackage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user?.id]);

  const selectedDateStr = selectedDate ? format(selectedDate, 'yyyy-MM-dd') : null;
  const underUnlimited = !!user && !!selectedDateStr && !!findUnlimitedFor(memberships, selectedDateStr);
  const shownMembership = pickDisplayMembership(memberships as any);
  const membershipLastDay = unlimitedPeriod(shownMembership)?.lastDay ?? null;

  const scrollToAction = (id: string) => {
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
  };

  const handleTimeSelect = async (time: string, dateStr?: string) => {
    trackFunnel('booking_time');
    setSelectedTime(time);
    if (!user) {
      // Guest flow: name + phone inline under the time
      trackFunnel('booking_payment');
      scrollToAction('booking-action');
      return;
    }
    setLoading(true);
    const has = await checkActivePackage(dateStr ?? selectedDateStr ?? undefined);
    setLoading(false);
    if (has) {
      scrollToAction('booking-action');
    } else {
      setSelectedPackage(null);
      setPaymentOpened(false);
      trackFunnel('booking_payment');
      setStep('payment');
    }
  };

  const handleDateSelect = (day: Date) => {
    if (isBefore(day, startOfDay(new Date()))) return;
    trackFunnel('booking_date');
    setSelectedDate(day);
    setSelectedTime(null);
    fetchSlots(day);
    scrollToAction('booking-times');
  };

  const handleQuickSlot = (dateStr: string, time: string) => {
    const day = new Date(`${dateStr}T12:00:00`);
    trackFunnel('booking_date');
    setSelectedDate(day);
    setCurrentMonth(day);
    fetchSlots(day);
    // The date state is not applied yet in this tick: pass the quick slot's own date.
    handleTimeSelect(time, dateStr);
  };

  // Nearest free slots (up to 4, next 14 days)
  const [nearestSlots, setNearestSlots] = useState<{ date: string; time: string }[]>([]);
  const [nearestLoading, setNearestLoading] = useState(false);
  useEffect(() => {
    if (!open || (initialStep && initialStep !== 'date')) return;
    let cancelled = false;
    (async () => {
      setNearestLoading(true);
      const found: { date: string; time: string }[] = [];
      for (let i = 0; i < 14 && found.length < 4; i++) {
        const d = new Date();
        d.setHours(12, 0, 0, 0);
        d.setDate(d.getDate() + i);
        const ds = format(d, 'yyyy-MM-dd');
        if (trainerDaysOff.includes(getDay(d)) || trainerBlockedDates.includes(ds)) continue;
        try {
          const { data } = await supabase.functions.invoke('book-session', {
            body: { action: 'getSlots', date: ds, forceClientView },
          });
          if (cancelled) return;
          if (data?.dayOff) continue;
          for (const s of (data?.slots || []) as TimeSlot[]) {
            if (found.length >= 4) break;
            if (s.available && (s.booked ?? 0) === 0 && hoursUntilCyprus(ds, s.time) > 3) {
              found.push({ date: ds, time: s.time });
            }
          }
        } catch { /* ignore */ }
      }
      if (!cancelled) { setNearestSlots(found); setNearestLoading(false); }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, trainerBlockedDates.join(',')]);

  const handleBook = async (options?: { goToPaymentDoneAfter?: boolean }) => {
    if (!selectedDate || !selectedTime) return;

    // Guest booking (no auth)
    if (!user) {
      if (!guestName.trim() || !guestPhone.trim() || !guestEmailValid) {
        toast({
          title: lang === 'en' ? 'Fill in all fields' : 'Заполните все поля',
          variant: 'destructive',
        });
        return;
      }
      setLoading(true);
      try {
        const { data, error } = await supabase.functions.invoke('book-session', {
          body: {
            action: 'guestBook',
            date: format(selectedDate, 'yyyy-MM-dd'),
            time: selectedTime,
            guest_name: guestName.trim(),
            guest_phone: `${guestCountryCode}${guestPhone.trim()}`,
            kind: guestKind,
            guest_email: guestEmail.trim(),
            lang: lang === 'en' ? 'en' : 'ru',
          },
        });
        if (error || data?.error) {
          const err = data?.error;
          trackFunnel('booking_error', { reason: `guest_submit:${err || error?.message || 'unknown'}`.slice(0, 80) });
          if (err === 'invalid_email') {
            toast({
              title: lang === 'en' ? 'Check your email address' : 'Проверьте адрес почты',
              variant: 'destructive',
            });
          } else if (err === 'duplicate_slot' || err === 'duplicate_pending') {
            const ex = data?.existing;
            const dateStr = ex ? new Date(`${ex.date}T12:00:00`).toLocaleDateString(lang === 'en' ? 'en-US' : 'ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }) : '';
            toast({
              title: lang === 'en' ? 'You already have this booking' : 'Вы уже записаны на это время',
              description: lang === 'en'
                ? `You are already booked for ${dateStr} at ${ex?.time}. Pick another day or time to add a new session.`
                : `Вы уже записаны на ${dateStr} в ${ex?.time}. Выберите другой день или время, чтобы добавить ещё одну тренировку.`,
              variant: 'destructive',
            });
          } else {

            toast({
              title: lang === 'en' ? 'Error' : 'Ошибка',
              description: err || error?.message || 'Unknown error',
              variant: 'destructive',
            });
          }
        } else {
          trackBookingDone(data?.booking_id ? `guest_${data.booking_id}` : undefined);
          setStep('done');
        }

      } catch (e: any) {
        trackFunnel('booking_error', { reason: `guest_exception:${e?.message || 'unknown'}`.slice(0, 80) });
        toast({ title: 'Error', description: e.message, variant: 'destructive' });
      }
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const bookBody: any = {
        action: 'book',
        date: format(selectedDate, 'yyyy-MM-dd'),
        time: selectedTime,
      };
      // If client went through payment step, flag as pending payment
      if (hasActivePackage === false && selectedPackage) {
        bookBody.pendingPayment = true;
        bookBody.selectedPackageSessions = selectedPackage.sessions;
        bookBody.selectedPackagePrice = selectedPackage.price;
        if ((selectedPackage as any).isUnlimited) bookBody.selectedPackageUnlimited = true;
      }
      const { data, error } = await supabase.functions.invoke('book-session', {
        body: bookBody,
      });
      if (error || data?.error) {
        const msg = data?.error || error?.message || '';
        trackFunnel('booking_error', { reason: `submit:${msg || 'unknown'}`.slice(0, 80) });
        if (error && !(await checkAccount())) {
          toast({
            title: lang === 'en' ? 'This account no longer exists' : 'Этот аккаунт больше не существует',
            description: lang === 'en' ? 'Please register again to book.' : 'Зарегистрируйтесь заново, чтобы записаться.',
            variant: 'destructive',
          });
          handleModalClose();
        } else if (msg.includes('Unauthorized') || msg.includes('401')) {
          toast({
            title: lang === 'en' ? 'Session expired' : 'Сессия истекла',
            description: lang === 'en' ? 'Please log in again to book' : 'Войдите заново для записи',
            variant: 'destructive',
          });
        } else if (data?.requiresPayment) {
          setHasActivePackage(false);
          setSelectedPackage(null);
          setPaymentOpened(false);
          setStep('payment');
        } else if (data?.error === 'one_per_day') {
          toast({
            title: lang === 'en' ? 'Only one session per day' : 'Одна запись в день',
            description: lang === 'en'
              ? "You already have a session that day. We try to keep slots open for everyone, so a second training the same day is only possible by arrangement with the trainer. Drop a message on WhatsApp or Telegram and we'll figure something out."
              : data.message,
            variant: 'destructive',
          });
        } else {
          toast({
            title: lang === 'en' ? 'Error' : 'Ошибка',
            description: msg || 'Unknown error',
            variant: 'destructive',
          });
        }
      } else {
        if (options?.goToPaymentDoneAfter) {
          setCompletedPendingPayment(true);
        }
        trackBookingDone(data?.session_id ? `session_${data.session_id}` : undefined);
          setStep('done');
      }
    } catch (e: any) {
      trackFunnel('booking_error', { reason: `exception:${e?.message || 'unknown'}`.slice(0, 80) });
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    }
    setLoading(false);
  };

  const handleCancel = async (sessionId: string) => {
    setCancellingId(sessionId);
    try {
      const { data, error } = await supabase.functions.invoke('book-session', {
        body: { action: 'cancel', session_id: sessionId },
      });
      if (error || data?.error) {
        toast({
          title: lang === 'en' ? 'Error' : 'Ошибка',
          description: data?.error || error?.message,
          variant: 'destructive',
        });
      } else {
        toast({ title: lang === 'en' ? 'Session cancelled' : 'Запись отменена' });
        fetchMySessions();
      }
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    }
    setCancellingId(null);
  };

  if (!open && !internalOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[210] bg-scrim/60 flex items-end sm:items-center justify-center"
        onClick={handleModalClose}
      >
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          onClick={e => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'en' ? 'Booking' : 'Бронирование'}
          className="bg-card w-full max-w-md md:max-w-2xl rounded-t-md sm:rounded-md max-h-[88dvh] min-h-[60dvh] md:min-h-0 overflow-y-auto overscroll-contain border border-foreground shadow-2xl flex flex-col"
        >
          {/* Header */}
          <div className="sticky top-0 bg-card z-10 px-5 pt-5 pb-3 border-b border-foreground">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {step === 'time' && (
                  <button onClick={() => setStep('date')} className="w-11 h-11 -my-1.5 rounded-md flex items-center justify-center hover:bg-secondary transition-colors">
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                )}
                {step === 'guest-info' && (
                  <button onClick={() => setStep('time')} className="w-11 h-11 -my-1.5 rounded-md flex items-center justify-center hover:bg-secondary transition-colors">
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                )}
                {step === 'confirm' && (
                  <button onClick={() => setStep(!user ? 'guest-info' : hasActivePackage === false ? 'payment' : 'time')} className="w-11 h-11 -my-1.5 rounded-md flex items-center justify-center hover:bg-secondary transition-colors">
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                )}
                {step === 'payment' && (
                  <button onClick={() => setStep('date')} className="w-11 h-11 -my-1.5 rounded-md flex items-center justify-center hover:bg-secondary transition-colors">
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                )}
                <h2 className="text-xl leading-tight">
                  {step === 'done'
                    ? (!user ? (lang === 'en' ? 'Request sent' : 'Заявка отправлена') : (lang === 'en' ? 'Booked!' : 'Записано!'))
                    : step === 'my-sessions'
                      ? (lang === 'en' ? 'My Sessions' : 'Мои записи')
                      : step === 'payment'
                        ? (lang === 'en' ? 'Payment' : 'Оплата')
                        : step === 'guest-info'
                          ? (lang === 'en' ? 'Your Info' : 'Ваши данные')
                          : (lang === 'en' ? 'Book Session' : 'Запись на тренировку')
                  }
                </h2>
              </div>
              <button aria-label={lang === 'en' ? 'Close booking' : 'Закрыть запись'} onClick={handleModalClose} className="w-11 h-11 -my-1.5 rounded-md flex items-center justify-center hover:bg-secondary transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step indicators */}
            {step !== 'done' && step !== 'my-sessions' && (
              <div className="flex gap-1 mt-3">
                {(hasActivePackage === false && user ? ['date', 'payment'] : ['date']).map((s, i, arr) => (
                  <div
                    key={s}
                    className={`h-0.5 flex-1 transition-colors ${
                      arr.indexOf(step as string) >= i ? 'bg-primary' : 'bg-secondary'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="p-5 md:p-8 flex-1 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-8">
            {/* === DATE STEP === */}
            {step === 'date' && (
              <div>
                {/* My sessions link */}
                {user && (
                  <button
                    onClick={() => { setStep('my-sessions'); fetchMySessions(); }}
                    className="w-full text-left text-xs text-primary font-semibold mb-4 flex items-center gap-1.5"
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    {lang === 'en' ? 'View my upcoming sessions' : 'Мои предстоящие записи'}
                  </button>
                )}

                {/* Nearest free slots — one tap */}
                {(nearestLoading || nearestSlots.length > 0) && (
                  <div className="mb-5">
                    <p className="text-xs font-semibold text-muted-foreground mb-2">
                      {lang === 'en' ? '⚡ Nearest free slots' : '⚡ Ближайшие свободные окна'}
                    </p>
                    {nearestLoading ? (
                      <div className="flex justify-center py-3"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {nearestSlots.map(s => {
                          const d = new Date(`${s.date}T12:00:00`);
                          const active = selectedDate && format(selectedDate, 'yyyy-MM-dd') === s.date && selectedTime === s.time;
                          return (
                            <button
                              key={`${s.date}-${s.time}`}
                              onClick={() => handleQuickSlot(s.date, s.time)}
                              className={`min-h-[2.75rem] py-2.5 px-3 rounded-md border text-sm font-semibold text-left transition-colors ${active ? 'border-foreground bg-primary text-primary-foreground' : 'border-border hover:border-foreground'}`}
                            >
                              <span className="capitalize">{isToday(d) ? (lang === 'en' ? 'Today' : 'Сегодня') : format(d, 'EEE, d MMM', { locale })}</span> · {s.time}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <p className="text-[10px] text-muted-foreground/60 mt-3">
                      {lang === 'en' ? 'Or pick any date below' : 'Или выберите любую дату ниже'}
                    </p>
                  </div>
                )}

                {/* Month nav */}
                <div className="flex items-center justify-between mb-4">
                  <button
                    onClick={() => setCurrentMonth(addMonths(currentMonth, -1))}
                    className="w-11 h-11 -my-1.5 rounded-md flex items-center justify-center hover:bg-secondary transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <h3 className="text-sm font-bold capitalize">
                    {format(currentMonth, 'LLLL yyyy', { locale })}
                  </h3>
                  <button
                    onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                    className="w-11 h-11 -my-1.5 rounded-md flex items-center justify-center hover:bg-secondary transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                {/* Day headers */}
                <div className="grid grid-cols-7 gap-1 mb-1">
                  {weekDays.map(d => (
                    <div key={d} className="text-center text-[10px] font-semibold text-muted-foreground uppercase">{d}</div>
                  ))}
                </div>

                {/* Calendar grid */}
                <div className="grid grid-cols-7 gap-1">
                  {monthDays.map(day => {
                    const inMonth = isSameMonth(day, currentMonth);
                    const past = isBefore(day, startOfDay(new Date()));
                    const today = isToday(day);
                    const selected = selectedDate && isSameDay(day, selectedDate);
                    const dayOfWeek = getDay(day);
                    const isWeekend = trainerDaysOff.includes(dayOfWeek);
                    const isDayOff = isWeekend && !trainerOverride;
                    const isBlocked = trainerBlockedDates.includes(format(day, 'yyyy-MM-dd')) && !trainerOverride;

                    return (
                      <button
                        key={day.toISOString()}
                        disabled={past || isDayOff || isBlocked}
                        onClick={() => handleDateSelect(day)}
                        className={`aspect-square md:aspect-auto md:h-12 rounded-md flex items-center justify-center text-sm font-medium transition-colors ${
                          selected
                            ? 'bg-primary text-primary-foreground'
                            : today && !isDayOff
                              ? 'ring-1 ring-inset ring-foreground font-extrabold'
                              : past || isDayOff || isBlocked
                                ? 'text-muted-foreground/45 cursor-not-allowed'
                                : isWeekend && trainerOverride
                                  ? 'hover:bg-secondary text-foreground/70 ring-1 ring-dashed ring-border'
                                  : !inMonth
                                    ? 'hover:bg-secondary text-foreground/60'
                                    : 'hover:bg-secondary text-foreground'
                        }`}
                      >
                        {format(day, 'd')}
                      </button>
                    );
                  })}
                </div>

                {!user && !selectedDate && (
                  <p className="text-xs text-primary/70 text-center mt-4 font-medium">
                    {lang === 'en' ? '✨ No account needed — just pick a date!' : '✨ Аккаунт не нужен — просто выберите дату!'}
                  </p>
                )}
              </div>
            )}

            {/* === TIME (inline under calendar) === */}
            {(step === 'date' || step === 'time') && selectedDate && (
              <div id="booking-times" className="mt-5 pt-4 border-t border-foreground">
                <p className="text-sm text-muted-foreground mb-2">
                  {format(selectedDate, 'EEEE, d MMMM', { locale })}
                </p>
                {/* Show timezone hint if user is NOT in Cyprus */}
                {(() => {
                  const userTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
                  if (userTz !== 'Asia/Nicosia' && userTz !== 'Europe/Nicosia') {
                    return (
                      <p className="text-[10px] text-muted-foreground/60 mb-3">
                        {lang === 'en' ? '⏰ Times shown in Limassol time (Cyprus)' : '⏰ Время указано по Лимассолу (Кипр)'}
                      </p>
                    );
                  }
                  return null;
                })()}

                {loading ? (
                  <div className="flex justify-center py-10">
                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {slots.map(slot => (
                      <button
                        key={slot.time}
                        disabled={!slot.available}
                        onClick={() => handleTimeSelect(slot.time)}
                        className={`min-h-[2.75rem] py-3 rounded-md border text-sm font-semibold transition-colors relative ${
                          !slot.available
                            ? 'border-transparent bg-secondary/50 text-muted-foreground/60 cursor-not-allowed line-through'
                            : selectedTime === slot.time
                              ? 'border-foreground bg-primary text-primary-foreground'
                              : 'border-border hover:border-foreground text-foreground'
                        }`}
                      >
                        {slot.time}
                      </button>
                    ))}
                  </div>
                )}

                {!loading && isDayOff && (
                  <p className="text-sm text-muted-foreground text-center mt-4">
                    {lang === 'en' ? 'Day off — no sessions available' : 'Выходной день — запись недоступна'}
                  </p>
                )}

                {!loading && !isDayOff && slots.filter(s => s.available).length === 0 && slots.length > 0 && (
                  <p className="text-sm text-muted-foreground text-center mt-4">
                    {lang === 'en' ? 'All slots are booked for this day' : 'Все слоты на этот день заняты'}
                  </p>
                )}

                {!loading && !isDayOff && slots.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center mt-4">
                    {lang === 'en' ? 'No available slots for this day' : 'Нет свободных слотов на этот день'}
                  </p>
                )}
              </div>
            )}

            {/* === INLINE CONFIRM for clients with a package === */}
            {step === 'date' && user && selectedDate && selectedTime && hasActivePackage === true && (
              <div id="booking-action" className="mt-5 space-y-3">
                <div className="border border-border rounded-md p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-md border border-border flex items-center justify-center">
                    <CalendarDays className="w-5 h-5 text-primary" />
                  </div>
                  <p className="text-sm font-bold capitalize">
                    {format(selectedDate, 'EEEE, d MMMM', { locale })} · {selectedTime}
                  </p>
                </div>
                {underUnlimited ? (
                  <p className="text-[11px] text-muted-foreground" data-testid="booking-unlimited-note">
                    {lang === 'en'
                      ? 'Unlimited membership: nothing is deducted. Cancel any time before the session — no penalties.'
                      : 'Безлимитный абонемент: ничего не списывается. Отменить можно в любой момент до начала — без штрафов.'}
                  </p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    ⚠️ {lang === 'en'
                      ? 'Free cancellation up to 24 hours before the session.'
                      : 'Бесплатная отмена за 24 часа до тренировки.'}
                  </p>
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); handleBook(); }}
                  disabled={loading}
                  className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] z-[1] w-full bg-primary text-primary-foreground font-bold py-4 rounded-md text-base active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (lang === 'en' ? 'Book' : 'Записаться')}
                </button>
              </div>
            )}

            {/* === GUEST INFO (inline under time) === */}
            {(step === 'date' || step === 'guest-info') && !user && selectedDate && selectedTime && (
              <div id="booking-action" className="space-y-5 mt-5">
                <div className="border border-border rounded-md p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-md border border-border flex items-center justify-center">
                    <CalendarDays className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">{format(selectedDate, 'EEEE, d MMMM', { locale })}</p>
                    <p className="text-xs text-muted-foreground">{selectedTime}</p>
                  </div>
                </div>

                <div>
                  <p className="text-sm font-semibold mb-1">
                    {lang === 'en' ? 'Your contact info' : 'Ваши контактные данные'}
                  </p>
                  <p className="text-xs text-muted-foreground mb-4">
                    {lang === 'en' ? 'We\'ll contact you to confirm the session' : 'Мы свяжемся с вами для подтверждения'}
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                      {lang === 'en' ? 'Your name' : 'Ваше имя'}
                    </label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input
                        type="text"
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder={lang === 'en' ? 'John' : 'Иван'}
                        className="w-full h-11 rounded-md border border-input bg-background pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                  </div>

                  <div onBlur={sendGuestLead}>
                    <label className="text-xs font-medium text-muted-foreground mb-1.5 block">
                      {lang === 'en' ? 'Phone number' : 'Номер телефона'}
                    </label>
                    <PhoneInput
                      countryCode={guestCountryCode}
                      onCountryCodeChange={setGuestCountryCode}
                      phone={guestPhone}
                      onPhoneChange={setGuestPhone}
                      countryCodes={COUNTRY_CODES}
                    />
                  </div>

                  <div>
                    <label htmlFor="guest-email" className="text-xs font-medium text-muted-foreground mb-1.5 block">
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input
                        id="guest-email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full h-11 rounded-md border border-input bg-background pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1.5">
                      {lang === 'en'
                        ? 'We will email your booking details, the payment link and the trainer\'s confirmation.'
                        : 'Пришлём на почту детали записи, ссылку на оплату и подтверждение тренера.'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {([
                    { id: 'consultation', en: 'Intro consultation', ru: 'Знакомство', sub: { en: '1 hour · 50€', ru: '1 час · 50€' } },
                    { id: 'session', en: 'Training session', ru: 'Тренировка', sub: { en: '1 hour · 100€', ru: '1 час · 100€' } },
                  ] as const).map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      data-track={`guest_kind_${o.id}`}
                      onClick={() => setGuestKind(o.id)}
                      className={`rounded-xl border p-3 text-left transition-colors ${guestKind === o.id ? 'border-foreground bg-primary text-primary-foreground [&_p]:text-inherit' : 'border-border bg-background hover:border-foreground'}`}
                    >
                      <p className="text-sm font-bold">{lang === 'en' ? o.en : o.ru}</p>
                      <p className="text-xs text-muted-foreground">{lang === 'en' ? o.sub.en : o.sub.ru}</p>
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => {
                    if (!guestName.trim() || !guestPhone.trim() || !guestEmailValid) {
                      toast({
                        title: lang === 'en' ? 'Fill in all fields' : 'Заполните все поля',
                        variant: 'destructive',
                      });
                      return;
                    }
                    handleBook();
                  }}
                  disabled={loading || !guestName.trim() || !guestPhone.trim() || !guestEmailValid}
                  className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-2xl text-base transition-transform active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (lang === 'en' ? 'Book' : 'Записаться')}
                </button>
                <p className="text-[10px] text-muted-foreground/70 text-center">
                  {guestKind === 'consultation'
                    ? (lang === 'en'
                      ? 'Intro consultation 50€ — we get to know each other, discuss your goals and try a few exercises. Paid on the spot via Revolut or cash.'
                      : 'Знакомство 50€ — обсудим цели и попробуем упражнения. Оплата на месте через Revolut или наличными.')
                    : (lang === 'en'
                      ? 'Single session 100€ — you can pay on the spot after the workout via Revolut or cash.'
                      : 'Разовая тренировка 100€ — можно оплатить уже на месте после тренировки через Revolut или наличными.')}
                </p>
                <a
                  href={`https://wa.me/35795144819?text=${encodeURIComponent(lang === 'en' ? 'Hi! I have a question about training.' : 'Здравствуйте! У меня вопрос о тренировках.')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-track="booking_whatsapp"
                  className="block w-full text-center border border-foreground rounded-md py-3 text-sm font-semibold hover:bg-foreground hover:text-background transition-colors"
                >
                  {lang === 'en' ? '💬 Not sure yet? Ask on WhatsApp' : '💬 Есть вопросы? Напишите в WhatsApp'}
                </a>
              </div>
            )}

            {step === 'payment' && selectedDate && selectedTime && (
              <div className="space-y-5">
                {/* Selected slot summary */}
                <div className="border border-border rounded-md p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-md border border-border flex items-center justify-center">
                    <CalendarDays className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">{format(selectedDate, 'EEEE, d MMMM', { locale })}</p>
                    <p className="text-xs text-muted-foreground">{selectedTime}</p>
                  </div>
                </div>

                <div>
                  <p className="text-sm font-semibold mb-1">
                    {lang === 'en' ? 'Choose a plan to continue' : 'Выберите вариант для продолжения'}
                  </p>
                  <p className="text-xs text-muted-foreground mb-4">
                    {lang === 'en'
                      ? 'You need to purchase a session or package to book a training.'
                      : 'Для записи на тренировку необходимо оплатить занятие или пакет.'}
                  </p>
                  {membershipLastDay && selectedDateStr && selectedDateStr > membershipLastDay && (
                    <p className="text-xs font-semibold mb-4" data-testid="booking-outside-membership">
                      {lang === 'en'
                        ? `Your Unlimited membership is valid through ${new Date(membershipLastDay + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })} — this date is outside it.`
                        : `Ваш безлимитный абонемент действует по ${new Date(membershipLastDay + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })} — эта дата в него не входит.`}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  {PACKAGES.map(pkg => (
                    <button
                      key={pkg.id}
                      onClick={() => setSelectedPackage(pkg)}
                      className={`w-full flex items-center justify-between p-4 rounded-md border transition-colors ${
                        selectedPackage?.id === pkg.id
                          ? 'border-foreground bg-secondary'
                          : 'border-border hover:border-foreground'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                          selectedPackage?.id === pkg.id ? 'bg-primary text-primary-foreground' : 'bg-secondary'
                        }`}>
                          {pkg.sessions === 1
                            ? <CreditCard className="w-4 h-4" />
                            : <Package className="w-4 h-4" />
                          }
                        </div>
                        <div className="text-left">
                          <p className="text-sm font-bold">{pkg.label[lang]}</p>
                          {(pkg as any).isUnlimited ? (
                            <p className="text-[10px] text-muted-foreground">
                              {lang === 'en'
                                ? '30 days from activation · Stop counting workouts.'
                                : '30 дней с активации · Перестаньте считать тренировки.'}
                            </p>
                          ) : (pkg as any).isConsultation ? (
                            <p className="text-[10px] text-muted-foreground">
                              {lang === 'en' ? 'Measurements, health check & plan' : 'Замеры, здоровье и план'}
                            </p>
                          ) : pkg.sessions > 1 ? (
                            <p className="text-[10px] text-muted-foreground">
                              {Math.round(pkg.price / pkg.sessions)}€ {lang === 'en' ? 'per session' : 'за занятие'}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <p className="text-base font-bold">{pkg.price}€</p>
                    </button>
                  ))}
                </div>

                {selectedPackage && (
                  <button
                    type="button"
                    onClick={() => handleBook({ goToPaymentDoneAfter: true })}
                    disabled={loading}
                    className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] z-[1] w-full bg-primary text-primary-foreground font-bold py-4 rounded-md text-base transition-transform active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <CreditCard className="w-5 h-5" />}
                    {lang === 'en' ? `Reserve ${selectedPackage.price}€` : `Записаться за ${selectedPackage.price}€`}
                  </button>
                )}

                <p className="text-[10px] text-muted-foreground/60 text-center">
                  {lang === 'en'
                    ? 'Payment via Revolut. Gym membership 150€/month paid separately.'
                    : 'Оплата через Revolut. Абонемент зала 150€/мес оплачивается отдельно.'}
                </p>
              </div>
            )}

            {step === 'confirm' && selectedDate && selectedTime && (
              <div className="space-y-6">
                <div className="border border-border rounded-md p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-md border border-border flex items-center justify-center">
                      <CalendarDays className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">{lang === 'en' ? 'Date' : 'Дата'}</p>
                      <p className="text-sm font-bold">{format(selectedDate, 'EEEE, d MMMM', { locale })}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-md border border-border flex items-center justify-center">
                      <Clock className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">{lang === 'en' ? 'Time' : 'Время'}</p>
                      <p className="text-sm font-bold">{selectedTime}</p>
                    </div>
                  </div>
                </div>

                {/* Guest info summary */}
                {!user && guestName && (
                  <div className="border border-border rounded-md p-5 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-md border border-border flex items-center justify-center">
                        <User className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">{lang === 'en' ? 'Name' : 'Имя'}</p>
                        <p className="text-sm font-bold">{guestName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-md border border-border flex items-center justify-center">
                        <Phone className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">{lang === 'en' ? 'Phone' : 'Телефон'}</p>
                        <p className="text-sm font-bold">{guestCountryCode}{guestPhone}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Guest price summary */}
                {!user && (
                  <div className="border border-foreground rounded-md p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-muted-foreground">
                        {lang === 'en' ? 'Single session' : 'Разовая тренировка'}
                      </p>
                      <p className="text-sm font-bold">100€</p>
                    </div>
                    <div className="h-px bg-border" />
                    <div className="flex items-center justify-between">
                      <p className="text-base font-bold">{lang === 'en' ? 'Total' : 'Итого'}</p>
                      <p className="text-lg font-extrabold text-primary">100€</p>
                    </div>
                    <p className="text-[10px] text-muted-foreground/70">
                      {lang === 'en'
                        ? 'You can pay on the spot after the workout via Revolut or cash.'
                        : 'Можно оплатить уже на месте после тренировки через Revolut или наличными.'}
                    </p>
                  </div>
                )}

                {user && underUnlimited && (
                  <div className="border border-border rounded-xl p-3">
                    <p className="text-xs font-medium">
                      {lang === 'en'
                        ? 'Unlimited membership: nothing is deducted. Cancel any time before the session — no penalties.'
                        : 'Безлимитный абонемент: ничего не списывается. Отменить можно в любой момент до начала — без штрафов.'}
                    </p>
                  </div>
                )}
                {user && !underUnlimited && (
                  <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-3">
                    <p className="text-xs text-destructive font-medium">
                      ⚠️ {lang === 'en'
                        ? 'Free cancellation up to 24 hours before the session. After that, the session will be deducted from your package.'
                        : 'Бесплатная отмена за 24 часа до тренировки. После этого занятие будет списано из пакета.'}
                    </p>
                  </div>
                )}

                <button
                  onClick={(e) => { e.stopPropagation(); handleBook(); }}
                  disabled={loading}
                  className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-2xl text-base transition-transform active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : completedPendingPayment ? (
                    <>{lang === 'en' ? 'Finish' : 'Готово'}</>
                  ) : (
                    <>{lang === 'en' ? 'Confirm Booking' : 'Подтвердить запись'}</>
                  )}
                </button>
              </div>
            )}

            {/* === DONE STEP === */}
            {step === 'done' && (
              <div className="text-center py-6 space-y-4">
                <div className="w-16 h-16 rounded-full border-2 border-success flex items-center justify-center mx-auto">
                  <Check className="w-8 h-8 text-success" />
                </div>
                <div>
                  <p className="font-heading text-2xl">{!user
                    ? (lang === 'en' ? 'Request sent!' : 'Заявка отправлена!')
                    : (lang === 'en' ? 'You\'re booked!' : 'Вы записаны!')}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {selectedDate && format(selectedDate, 'EEEE, d MMMM', { locale })} {lang === 'en' ? 'at' : 'в'} {selectedTime}
                  </p>
                  {selectedDate && selectedTime && (
                    <LocalTimeLine
                      date={format(selectedDate, 'yyyy-MM-dd')}
                      time={selectedTime}
                      showHint
                      className="justify-center"
                    />
                  )}
                </div>

                {!user && guestEmail && (
                  <p className="text-sm text-muted-foreground" data-testid="guest-booking-email-note">
                    {lang === 'en'
                      ? `We sent the details and the payment link to ${guestEmail.trim()}. The trainer will confirm your booking — you will get another email.`
                      : `Детали и ссылку на оплату отправили на ${guestEmail.trim()}. Тренер подтвердит запись — вы получите ещё одно письмо.`}
                  </p>
                )}

                {completedPendingPayment && selectedPackage && (
                  <div className="border border-foreground rounded-md p-4 space-y-3 text-left">
                    <p className="text-sm font-bold text-center">
                      {lang === 'en' ? 'Complete your payment' : 'Осталось оплатить'}
                    </p>
                    <p className="text-xs text-muted-foreground text-center">
                      {lang === 'en'
                        ? `Pay ${selectedPackage.price}€ via Revolut to confirm your slot. You can return to the app anytime.`
                        : `Оплатите ${selectedPackage.price}€ через Revolut для подтверждения слота. Вы сможете вернуться в приложение в любой момент.`}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        savePendingPaymentState();
                        const opened = openRevolut();
                        if (!opened) {
                          toast({
                            title: lang === 'en' ? 'Revolut did not open' : 'Revolut не открылся',
                            description: lang === 'en'
                              ? 'Allow pop-ups or open the payment link from the message.'
                              : 'Разрешите всплывающие окна или откройте ссылку оплаты из сообщения.',
                            variant: 'destructive',
                          });
                          return;
                        }
                        // Close booking modal so the user lands on their dashboard
                        // while paying in the Revolut window.
                        setInternalOpen(false);
                        onClose();
                      }}
                      className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-2xl text-sm flex items-center justify-center gap-2"
                    >
                      <CreditCard className="w-4 h-4" />
                      {lang === 'en' ? `Pay ${selectedPackage.price}€ in Revolut` : `Оплатить ${selectedPackage.price}€ в Revolut`}
                    </button>
                  </div>
                )}

                {offerEmailAfterBooking && (
                  <div className="text-left">
                    <AddEmailCard context="booking" onSaved={() => refreshProfile()} />
                  </div>
                )}

                {!offerEmailAfterBooking && (
                  <p className="text-xs text-muted-foreground">
                    {!user
                      ? (lang === 'en'
                        ? 'The trainer will contact you to confirm the session'
                        : 'Тренер свяжется с вами для подтверждения')
                      : (lang === 'en'
                        ? 'Booking confirmations and schedule changes are sent to your confirmed email'
                        : 'Подтверждения записи и изменения расписания приходят на вашу подтверждённую почту')
                    }
                  </p>
                )}

                <div className="flex flex-col gap-2 pt-2">
                  <button
                    onClick={() => {
                      // Reset and go back to date picker for another booking
                      clearPendingPaymentState();
                      setStep('date');
                      setSelectedDate(null);
                      setSelectedTime(null);
                      setSelectedPackage(null);
                      setCompletedPendingPayment(false);
                      setHasActivePackage(null);
                      // Don't call onBooked — that would close the modal in parent
                    }}
                    className="w-full border border-foreground text-foreground font-semibold py-3 rounded-md text-sm hover:bg-foreground hover:text-background transition-colors"
                  >
                    {lang === 'en' ? 'Book another session' : 'Записаться ещё'}
                  </button>
                  <button
                    onClick={() => { clearPendingPaymentState(); setInternalOpen(false); onClose(); onBooked?.(); }}
                    className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-2xl text-sm"
                  >
                    {lang === 'en' ? 'Done' : 'Готово'}
                  </button>
                </div>
              </div>
            )}

            {/* === MY SESSIONS === */}
            {step === 'my-sessions' && (
              <div>
                {loading ? (
                  <div className="flex justify-center py-10">
                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                  </div>
                ) : mySessions.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-sm text-muted-foreground mb-6">
                      {lang === 'en' ? 'No upcoming sessions' : 'Нет предстоящих записей'}
                    </p>
                    <button
                      onClick={() => setStep('date')}
                      className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-2xl text-base transition-transform active:scale-[0.98] flex items-center justify-center gap-2"
                    >
                      <CalendarDays className="w-5 h-5" />
                      {lang === 'en' ? 'Book a session' : 'Забронировать занятие'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {mySessions.map(s => {
                      // Unlimited members are not bound by the 24-hour rule: any time before the start.
                      const hoursLeft = hoursUntilCyprus(s.session_date, s.session_time || '00:00');
                      const canCancel = findUnlimitedFor(memberships, s.session_date) ? hoursLeft > 0 : hoursLeft >= 24;

                      return (
                        <div key={s.id} className="flex items-center justify-between border-b border-border px-1 py-3">
                          <div>
                            <p className="text-sm font-semibold">
                              {new Date(s.session_date + 'T00:00:00').toLocaleDateString(lang === 'en' ? 'en-US' : 'ru-RU', { weekday: 'short', day: 'numeric', month: 'short' })}
                            </p>
                            {s.session_time && (
                              <p className="text-xs text-muted-foreground">{s.session_time.slice(0, 5)}</p>
                            )}
                            <LocalTimeLine date={s.session_date} time={s.session_time} className="mt-0.5" />
                          </div>
                          {canCancel ? (
                            <button
                              onClick={() => handleCancel(s.id)}
                              disabled={cancellingId === s.id}
                              className="text-xs text-destructive font-semibold bg-destructive/10 px-3 py-1.5 rounded-lg hover:bg-destructive/20 transition-colors disabled:opacity-50"
                            >
                              {cancellingId === s.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                lang === 'en' ? 'Cancel' : 'Отменить'
                              )}
                            </button>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">
                              {lang === 'en' ? '< 24h' : '< 24ч'}
                            </span>
                          )}
                        </div>
                      );
                    })}

                    {/* Book new session CTA */}
                    <div className="pt-4">
                      <button
                        onClick={() => setStep('date')}
                        className="w-full bg-primary text-primary-foreground font-bold py-4 rounded-2xl text-base transition-transform active:scale-[0.98] flex items-center justify-center gap-2"
                      >
                        <CalendarDays className="w-5 h-5" />
                        {lang === 'en' ? 'Book another session' : 'Добавить занятие'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default BookingModal;
