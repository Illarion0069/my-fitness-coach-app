import React, { useEffect, useMemo, useState } from 'react';
import { addDays, format, isSameDay, startOfWeek } from 'date-fns';
import { enUS, ru } from 'date-fns/locale';
import { CalendarDays, ChevronLeft, ChevronRight, Ban } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import TrainerBlockModal from './TrainerBlockModal';
import DayTimeline, { type TimelineEntry } from './trainer-calendar/DayTimeline';
import { trainerDaySlots } from './trainer-calendar/daySlots';
import WeekCalendar from './trainer-calendar/WeekCalendar';
import { moveRecurringDay } from './trainer-calendar/moveEntry';
import { Button } from '@/components/ui/button';
import { sessionAdded, sessionCancelled, sessionMoved, type BiText } from '@/lib/scheduleNotifications';
import ScheduleNotifyPrompt, { type ScheduleNotice } from './ScheduleNotifyPrompt';
import { useWideTrainerCalendar } from '@/hooks/useWideTrainerCalendar';
import { findUnlimitedFor, isUnlimited, type MembershipLike } from '../../supabase/functions/_shared/unlimitedMembership';

interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  email?: string | null;
}

interface ScheduledSession {
  id: string;
  user_id: string;
  trainer_user_id: string;
  session_date: string;
  session_time: string | null;
  is_recurring: boolean;
  recurrence_day: number | null;
  recurrence_time: string | null;
  is_deducted: boolean;
  duration_minutes: number;
  recurring_exceptions: string[];
  notes: string | null;
  package_id?: string | null;
}

interface TrainerBlock {
  id: string;
  trainer_user_id: string;
  block_type: string;
  title: string | null;
  block_date: string | null;
  block_time: string;
  duration_minutes: number;
  is_recurring: boolean;
  recurrence_day: number | null;
  linked_session_id: string | null;
  recurring_exceptions: string[];
}

interface GuestBooking {
  id: string;
  guest_name: string;
  guest_phone: string;
  guest_email?: string | null;
  session_date: string;
  session_time: string | null;
  status: string;
  notes: string | null;
}

interface Props {
  lang: string;
  clients: Profile[];
  onSessionChange?: () => void;
}

const WORK_START = 7;
const WORK_END = 19;
const WEEKEND_DAYS = [0, 6]; // Sun, Sat — always off

const dayNamesRu = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const dayNamesEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const TrainerCalendar = ({ lang, clients, onSessionChange }: Props) => {
  const { toast } = useToast();
  const locale = lang === 'en' ? enUS : ru;
  const wideCalendar = useWideTrainerCalendar();

  const [selectedDate, setSelectedDate] = useState(new Date());
  const [calendarView, setCalendarView] = useState<'week' | 'day'>('week');
  const [openEntryId, setOpenEntryId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ScheduledSession[]>([]);
  const [blocks, setBlocks] = useState<TrainerBlock[]>([]);
  const [guestBookings, setGuestBookings] = useState<GuestBooking[]>([]);
  const [clientRemaining, setClientRemaining] = useState<Record<string, { remaining: number; total: number }>>({});
  const [clientMemberships, setClientMemberships] = useState<Record<string, MembershipLike[]>>({});
  const [showBlockModal, setShowBlockModal] = useState<string | null>(null);
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [notifyPrompt, setNotifyPrompt] = useState<ScheduleNotice | null>(null);

  const showNotifyPrompt = (session: ScheduledSession, actionType: string, details: BiText) => {
    const manualMatch = session.notes?.match(/^👤 (.+?) \(manual\)$/);
    if (manualMatch) return; // manual entries have no real client
    const client = clients.find(c => c.user_id === session.user_id);
    if (!client) return;
    setNotifyPrompt({ clientUserId: session.user_id, clientName: client.full_name, clientEmail: client.email, actionType, details });
  };

  const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');
  const dayOfWeek = selectedDate.getDay();
  const dayNames = lang === 'en' ? dayNamesEn : dayNamesRu;
  const isDayOff = WEEKEND_DAYS.includes(dayOfWeek);
  const isBlockedDate = blockedDates.includes(selectedDateStr);

  const fetchSessions = async () => {
    const { data } = await supabase
      .from('scheduled_sessions')
      .select('*')
      .order('session_date', { ascending: true });

    setSessions((data as ScheduledSession[]) || []);
  };

  const fetchBlocks = async () => {
    const { data } = await supabase
      .from('trainer_blocks')
      .select('*')
      .order('block_time', { ascending: true });

    setBlocks((data as TrainerBlock[]) || []);
  };

  const fetchClientPackages = async () => {
    const { data } = await supabase
      .from('client_packages')
      .select('user_id, total_sessions, used_sessions, is_active, created_at, package_type, activated_at')
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    const nextMap: Record<string, { remaining: number; total: number }> = {};
    const nextMemberships: Record<string, MembershipLike[]> = {};
    (data || []).forEach((pkg) => {
      if (isUnlimited(pkg)) {
        (nextMemberships[pkg.user_id] ||= []).push(pkg);
        return;
      }
      const remaining = pkg.total_sessions - pkg.used_sessions;
      if (remaining > 0 && !nextMap[pkg.user_id]) {
        nextMap[pkg.user_id] = { remaining, total: pkg.total_sessions };
      }
    });
    setClientRemaining(nextMap);
    setClientMemberships(nextMemberships);
  };

  const fetchBlockedDates = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from('trainer_working_hours')
      .select('blocked_dates')
      .eq('trainer_user_id', user.id)
      .maybeSingle();

    if (data) {
      setBlockedDates(data.blocked_dates || []);
    }
  };

  const fetchGuestBookings = async () => {
    const { data } = await supabase
      .from('guest_bookings')
      .select('*')
      .order('session_date', { ascending: true });
    setGuestBookings((data as GuestBooking[]) || []);
  };

  useEffect(() => {
    Promise.all([fetchSessions(), fetchBlocks(), fetchClientPackages(), fetchBlockedDates(), fetchGuestBookings()]);
  }, []);


  const daySessions = useMemo(() => {
    const items = sessions.filter((session) => {
      if (session.is_recurring && session.recurrence_day === dayOfWeek) {
        // Recurring series only applies from its start date forward
        if (session.session_date && selectedDateStr < session.session_date) return false;
        if (session.recurring_exceptions?.includes(selectedDateStr)) return false;
        if ((session as any).recurrence_end_date && selectedDateStr > (session as any).recurrence_end_date) return false;
        return true;
      }
      return !session.is_recurring && session.session_date === selectedDateStr;
    });

    return items.sort((a, b) => {
      const timeA = (a.is_recurring ? a.recurrence_time : a.session_time) || '99:99';
      const timeB = (b.is_recurring ? b.recurrence_time : b.session_time) || '99:99';
      return timeA.localeCompare(timeB);
    });
  }, [sessions, dayOfWeek, selectedDateStr]);


  const dayBlocks = useMemo(() => {
    const items = blocks.filter((block) => {
      if (block.is_recurring && block.recurrence_day === dayOfWeek) {
        return !block.recurring_exceptions?.includes(selectedDateStr);
      }
      return !block.is_recurring && block.block_date === selectedDateStr;
    });

    return items.sort((a, b) => a.block_time.localeCompare(b.block_time));
  }, [blocks, dayOfWeek, selectedDateStr]);

  const dayGuests = useMemo(() => {
    return guestBookings
      .filter((g) => g.session_date === selectedDateStr && g.status !== 'cancelled' && g.status !== 'rejected')
      .sort((a, b) => (a.session_time || '99:99').localeCompare(b.session_time || '99:99'));
  }, [guestBookings, selectedDateStr]);

  const deleteGuestBooking = async (id: string) => {
    const { error } = await supabase.from('guest_bookings').delete().eq('id', id);
    if (error) {
      toast({ title: lang === 'en' ? 'Error' : 'Ошибка', variant: 'destructive' });
      return;
    }
    await fetchGuestBookings();
    toast({ title: lang === 'en' ? 'Guest booking removed' : 'Гостевая запись удалена' });
  };

  // Confirm or decline a guest request; the server emails the guest the decision.
  const decideGuestBooking = async (id: string, decision: 'confirm' | 'reject') => {
    const { data, error } = await supabase.functions.invoke('book-session', {
      body: { action: 'guestDecision', booking_id: id, decision },
    });
    await fetchGuestBookings();
    if (error || data?.error) {
      toast({
        title: lang === 'en' ? 'Could not save the decision' : 'Не удалось сохранить решение',
        description: data?.error === 'already_decided'
          ? (lang === 'en' ? 'This request has already been decided.' : 'По этой заявке решение уже принято.')
          : undefined,
        variant: 'destructive',
      });
      return;
    }
    const done = decision === 'confirm'
      ? (lang === 'en' ? 'Guest booking confirmed' : 'Гостевая запись подтверждена')
      : (lang === 'en' ? 'Guest booking declined, the time is free again' : 'Гостевая запись отклонена, время снова свободно');
    toast({
      title: done,
      description: data?.emailed
        ? (lang === 'en' ? 'The guest was notified by email.' : 'Гостю отправлено письмо.')
        : data?.has_email
          ? (lang === 'en' ? 'The email could not be sent — contact the guest by phone.' : 'Письмо отправить не удалось — свяжитесь с гостем по телефону.')
          : (lang === 'en' ? 'The guest left no email — contact them by phone.' : 'Гость не оставил почту — свяжитесь с ним по телефону.'),
    });
  };

  const getClientName = (session: ScheduledSession) => {
    const manualMatch = session.notes?.match(/^👤 (.+?) \(manual\)$/);
    if (manualMatch?.[1]) return manualMatch[1];
    return clients.find((client) => client.user_id === session.user_id)?.full_name || '—';
  };


  const deleteOneOffSession = async (session: ScheduledSession) => {
    const {
      data: { session: authSession },
    } = await supabase.auth.getSession();
    const token = authSession?.access_token;

    const res = await supabase.functions.invoke('restore-session', {
      body: { sessionId: session.id, userId: session.user_id },
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (res.error) {
      toast({ title: lang === 'en' ? 'Error removing session' : 'Ошибка при удалении', variant: 'destructive' });
      return;
    }

    await Promise.all([fetchSessions(), fetchClientPackages()]);
    onSessionChange?.();
    toast({ title: lang === 'en' ? 'Session removed' : 'Тренировка удалена' });

    showNotifyPrompt(session, 'session_cancelled', sessionCancelled({ date: session.session_date, time: session.session_time }));
  };

  const deleteRecurringForDay = async (session: ScheduledSession) => {
    const exceptions = [...(session.recurring_exceptions || []), selectedDateStr];
    await supabase.from('scheduled_sessions').update({ recurring_exceptions: exceptions }).eq('id', session.id);

    // Auto-refund if this date was already deducted
    if (session.package_id) {
      try {
        await supabase.functions.invoke('refund-cancelled-session', {
          body: { session_id: session.id, cancelled_date: selectedDateStr },
        });
      } catch (e) {
        console.error('Refund check failed:', e);
      }
    }

    await Promise.all([fetchSessions(), fetchClientPackages()]);
    onSessionChange?.();
    toast({ title: lang === 'en' ? 'Occurrence removed' : 'Тренировка на этот день удалена' });

    showNotifyPrompt(session, 'session_cancelled', sessionCancelled({ date: selectedDateStr, time: session.recurrence_time }));
  };

  const deleteRecurringSeries = async (session: ScheduledSession) => {
    // Preserve history: end the series the day before the selected date.
    // Today and all future occurrences will no longer appear or be deducted.
    const sel = new Date(`${selectedDateStr}T12:00:00`);
    sel.setDate(sel.getDate() - 1);
    const endDate = sel.toISOString().split('T')[0];
    await supabase
      .from('scheduled_sessions')
      .update({ recurrence_end_date: endDate } as any)
      .eq('id', session.id);
    await Promise.all([fetchSessions(), fetchClientPackages()]);
    onSessionChange?.();
    toast({ title: lang === 'en' ? 'Series ended' : 'Серия завершена' });
    showNotifyPrompt(session, 'session_cancelled', sessionCancelled({ seriesEnded: true }));
  };


  const deleteBlockForDay = async (block: TrainerBlock) => {
    const exceptions = [...(block.recurring_exceptions || []), selectedDateStr];
    await supabase.from('trainer_blocks').update({ recurring_exceptions: exceptions }).eq('id', block.id);

    await fetchBlocks();
    toast({ title: lang === 'en' ? 'Occurrence removed' : 'Блок на этот день удалён' });
  };

  const deleteBlockSeries = async (block: TrainerBlock) => {
    await supabase.from('trainer_blocks').delete().eq('id', block.id);
    
    await fetchBlocks();
    toast({ title: lang === 'en' ? 'Series removed' : 'Серия удалена' });
  };

  const saveBlock = async (block: {
    block_type: string;
    title: string | null;
    block_time: string;
    duration_minutes: number;
    is_recurring: boolean;
    recurrence_day: number | null;
    block_date: string | null;
  }) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from('trainer_blocks').insert({
      trainer_user_id: user.id,
      ...block,
    });

    setShowBlockModal(null);
    await fetchBlocks();
    toast({ title: lang === 'en' ? 'Block added' : 'Блок добавлен' });
  };

  const createOfflineClient = async ({
    full_name,
    phone,
    email,
  }: {
    full_name: string;
    phone: string;
    email: string;
  }): Promise<{ user_id: string } | null> => {
    const res = await supabase.functions.invoke('create-offline-client', {
      body: { full_name, phone, email, preferred_language: lang },
    });

    let errorMsg = (res.data as any)?.error || '';
    if (!errorMsg && res.error) {
      try {
        const ctx = (res.error as any).context;
        if (ctx && typeof ctx.json === 'function') {
          const body = await ctx.json();
          errorMsg = body?.error || '';
        }
      } catch {}
      if (!errorMsg) errorMsg = res.error.message;
    }

    if (errorMsg || !(res.data as any)?.user_id) {
      toast({
        title: errorMsg || (lang === 'en' ? 'Failed to create client' : 'Не удалось создать клиента'),
        variant: 'destructive',
      });
      return null;
    }

    onSessionChange?.();
    toast({ title: lang === 'en' ? 'Client created' : 'Клиент создан' });
    return { user_id: (res.data as any).user_id };
  };

  const onAddSessionFromModal = async ({

    clientId,
    manualName,
    time,
    travelMinutes,
    isRecurring,
    recurrenceDay,
  }: {
    clientId: string;
    manualName: string;
    time: string;
    travelMinutes: number;
    isRecurring: boolean;
    recurrenceDay: number | null;
  }) => {
    setShowBlockModal(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    if (clientId && !isRecurring) {
      const res = await supabase.functions.invoke('book-session', {
        body: {
          action: 'trainerBook',
          client_user_id: clientId,
          date: selectedDateStr,
          time,
        },
      });

      if (res.error || !res.data?.success) {
        let errorMsg = res.data?.error || '';
        if (!errorMsg && res.error) {
          try {
            const ctx = (res.error as any).context;
            if (ctx && typeof ctx.json === 'function') {
              const body = await ctx.json();
              errorMsg = body?.error || '';
            }
          } catch {}
          if (!errorMsg) errorMsg = res.error.message;
        }
        toast({
          title: errorMsg || (lang === 'en' ? 'Failed to add session' : 'Не удалось добавить тренировку'),
          variant: 'destructive',
        });
        return;
      }
    } else {
      const notes = manualName && !clientId ? `👤 ${manualName} (manual)` : null;
      await supabase.from('scheduled_sessions').insert({
        user_id: clientId || user.id,
        trainer_user_id: user.id,
        session_date: selectedDateStr,
        session_time: isRecurring ? null : time || null,
        is_recurring: isRecurring,
        recurrence_day: isRecurring ? recurrenceDay : null,
        recurrence_time: isRecurring ? time || null : null,
        notes,
      });
    }

    if (travelMinutes > 0 && time) {
      const [hours, minutes] = time.split(':').map(Number);
      const startMinutes = hours * 60 + (minutes || 0) - travelMinutes;
      const travelHour = Math.max(0, Math.floor(startMinutes / 60));
      const travelMinute = Math.max(0, startMinutes % 60);
      const travelTime = `${String(travelHour).padStart(2, '0')}:${String(travelMinute).padStart(2, '0')}`;

      await supabase.from('trainer_blocks').insert({
        trainer_user_id: user.id,
        block_type: 'travel',
        title: lang === 'en' ? 'Travel' : 'В пути',
        block_time: travelTime,
        duration_minutes: travelMinutes,
        is_recurring: isRecurring,
        recurrence_day: isRecurring ? recurrenceDay : null,
        block_date: isRecurring ? null : selectedDateStr,
      });
    }

    await Promise.all([fetchSessions(), fetchBlocks(), fetchClientPackages()]);
    onSessionChange?.();
    toast({ title: lang === 'en' ? 'Session added' : 'Тренировка добавлена' });

    // Show notify prompt for real clients
    if (clientId) {
      const client = clients.find(c => c.user_id === clientId);
      if (client) {
        const recurDayEn = dayNamesEn[recurrenceDay];
        const recurDayRu = dayNamesRu[recurrenceDay];
        const details = sessionAdded(
          isRecurring
            ? { mode: 'recurring', time, recurDayEn, recurDayRu }
            : { mode: 'once', date: selectedDateStr, time }
        );
        setNotifyPrompt({
          clientUserId: clientId,
          clientName: client.full_name,
          clientEmail: client.email,
          actionType: 'session_added',
          details,
        });
      }
    }
  };

  const blockTypeLabel = (block: TrainerBlock) => {
    if (block.title) return block.title;
    if (block.block_type === 'travel') return lang === 'en' ? 'Travel' : 'В пути';
    if (block.block_type === 'reload') return 'Reload';
    if (block.block_type === 'personal') return lang === 'en' ? 'Personal' : 'Личное';
    return lang === 'en' ? 'Blocked' : 'Закрыто';
  };

  const toggleBlockedDate = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const newBlocked = isBlockedDate
      ? blockedDates.filter(d => d !== selectedDateStr)
      : [...blockedDates, selectedDateStr].sort();

    const { error } = await supabase
      .from('trainer_working_hours')
      .upsert({
        trainer_user_id: user.id,
        work_start_hour: WORK_START,
        work_end_hour: WORK_END,
        days_off: WEEKEND_DAYS,
        blocked_dates: newBlocked,
      }, { onConflict: 'trainer_user_id' });

    if (!error) {
      setBlockedDates(newBlocked);
      toast({
        title: isBlockedDate
          ? (lang === 'en' ? 'Day opened' : 'День открыт')
          : (lang === 'en' ? 'Day closed' : 'День закрыт'),
      });
    }
  };

  const slots = trainerDaySlots;

  const weekDays = useMemo(() => {
    const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1, locale });
    return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  }, [locale, selectedDate]);

  const timelineEntries = useMemo<TimelineEntry[]>(() => {
    const sessionEntries = daySessions.map((session) => {
      const time = session.is_recurring ? session.recurrence_time : session.session_time;
      const remaining = clientRemaining[session.user_id];
      // Covered by an Unlimited membership on this very day: no balance to show.
      const unlimitedToday = !!findUnlimitedFor(clientMemberships[session.user_id], selectedDateStr);

      return {
        id: session.id,
        kind: 'session' as const,
        title: getClientName(session),
        subtitle: unlimitedToday ? (lang === 'en' ? '∞ Unlimited' : '∞ Безлимит') : remaining ? `${lang === 'en' ? 'Left' : 'Осталось'}: ${remaining.remaining}/${remaining.total}` : session.notes || undefined,
        time: time || '09:00',
        durationMinutes: session.duration_minutes || 60,
        isRecurring: session.is_recurring,
        tone: 'session' as const,
      };
    });

    const blockEntries = dayBlocks.map((block) => ({
      id: block.id,
      kind: 'block' as const,
      title: blockTypeLabel(block),
      subtitle: `${block.duration_minutes} ${lang === 'en' ? 'min' : 'мин'}`,
      time: block.block_time,
      durationMinutes: block.duration_minutes,
      isRecurring: block.is_recurring,
      tone:
        block.block_type === 'travel'
          ? ('travel' as const)
          : block.block_type === 'reload'
            ? ('reload' as const)
            : block.block_type === 'personal'
              ? ('personal' as const)
              : block.block_type === 'block'
                ? ('blocked' as const)
                : ('neutral' as const),
    }));

    const guestEntries = dayGuests.map((g) => ({
      id: `guest:${g.id}`,
      kind: 'session' as const,
      title: `👤 ${g.guest_name}`,
      subtitle: `${lang === 'en' ? 'Guest' : 'Гость'} · ${g.status === 'confirmed'
        ? (lang === 'en' ? 'confirmed' : 'подтверждено')
        : (lang === 'en' ? 'awaiting your confirmation' : 'ждёт подтверждения')} · ${g.guest_phone}${g.guest_email ? ` · ${g.guest_email}` : ''}`,
      awaitingDecision: g.status === 'pending',
      time: (g.session_time || '09:00').slice(0, 5),
      durationMinutes: 60,
      isRecurring: false,
      tone: 'guest' as const,
    }));

    return [...sessionEntries, ...blockEntries, ...guestEntries].sort((a, b) => a.time.localeCompare(b.time));
  }, [clientRemaining, clientMemberships, selectedDateStr, dayBlocks, daySessions, dayGuests, lang]);

  // Read-only week projection: the same recurrence/start/end/exception rules as the day view.
  const weekCalendarDays = weekDays.map(date => {
    const key = format(date, 'yyyy-MM-dd');
    const weekday = date.getDay();
    const weekSessions = sessions.filter(session => {
      if (session.is_recurring && session.recurrence_day === weekday) {
        if (session.session_date && key < session.session_date) return false;
        if (session.recurring_exceptions?.includes(key)) return false;
        const end = (session as ScheduledSession & { recurrence_end_date?: string }).recurrence_end_date;
        if (end && key > end) return false;
        return true;
      }
      return !session.is_recurring && session.session_date === key;
    });
    const weekBlocks = blocks.filter(block => block.is_recurring && block.recurrence_day === weekday
      ? !block.recurring_exceptions?.includes(key)
      : !block.is_recurring && block.block_date === key);
    const weekGuests = guestBookings.filter(guest => guest.session_date === key && guest.status !== 'cancelled' && guest.status !== 'rejected');
    const entries: TimelineEntry[] = [
      ...weekSessions.map(session => ({ id: session.id, kind: 'session' as const, title: getClientName(session), time: (session.is_recurring ? session.recurrence_time : session.session_time) || '09:00', durationMinutes: session.duration_minutes || 60, isRecurring: session.is_recurring, tone: 'session' as const })),
      ...weekBlocks.map(block => ({ id: block.id, kind: 'block' as const, title: blockTypeLabel(block), time: block.block_time, durationMinutes: block.duration_minutes, isRecurring: block.is_recurring,
        tone: (block.block_type === 'travel' ? 'travel' : block.block_type === 'reload' ? 'reload' : block.block_type === 'personal' ? 'personal' : block.block_type === 'block' ? 'blocked' : 'neutral') as TimelineEntry['tone'] })),
      ...weekGuests.map(guest => ({ id: `guest:${guest.id}`, kind: 'session' as const, title: `👤 ${guest.guest_name}`, time: (guest.session_time || '09:00').slice(0, 5), durationMinutes: 60, isRecurring: false, tone: 'guest' as const })),
    ];
    return { date, entries };
  });


  return (
    <div className={wideCalendar ? "space-y-3" : "space-y-4"}>
      <div className="space-y-3">
      <div className={wideCalendar ? "space-y-2" : "space-y-4"}>
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" size="icon" aria-label={lang === 'en' ? 'Previous period' : 'Предыдущий период'}
            onClick={() => setSelectedDate(addDays(selectedDate, wideCalendar && calendarView === 'week' ? -7 : -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="min-w-0 flex-1 text-center">
            <p className={`text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground ${wideCalendar ? "hidden" : ""}`}>{lang === 'en' ? 'Selected day' : 'Выбранный день'}</p>
            <p className={`mt-0.5 truncate font-heading text-lg font-bold capitalize leading-tight tabular-nums ${wideCalendar ? "hidden" : ""}`}>{format(selectedDate, 'EEEE, d MMMM', { locale })}</p>
            <p className={`font-heading text-xl font-bold capitalize leading-tight tabular-nums ${wideCalendar ? "" : "hidden"}`}>{calendarView === 'week' ? `${format(weekDays[0], 'd MMM', { locale })} — ${format(weekDays[6], 'd MMM yyyy', { locale })}` : format(selectedDate, 'EEEE, d MMMM', { locale })}</p>
            {!isSameDay(selectedDate, new Date()) && (
              <button
                type="button"
                onClick={() => setSelectedDate(new Date())}
                className="mt-1.5 inline-flex h-7 items-center border border-border px-2.5 text-[11px] font-semibold text-foreground hover:border-foreground transition-colors"
              >
                {lang === 'en' ? 'Today' : 'Сегодня'}
              </button>
            )}
          </div>

          <Button variant="outline" size="icon" aria-label={lang === 'en' ? 'Next period' : 'Следующий период'}
            onClick={() => setSelectedDate(addDays(selectedDate, wideCalendar && calendarView === 'week' ? 7 : 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className={`grid grid-cols-7 gap-1.5 ${wideCalendar && calendarView === 'week' ? 'hidden' : ''}`}>
          {weekDays.map((date) => {
            const active = isSameDay(date, selectedDate);
            const isCurrentDay = isSameDay(date, new Date());
            const dateStr = format(date, 'yyyy-MM-dd');
            const isBlocked = blockedDates.includes(dateStr);
            const isWeeklyOff = WEEKEND_DAYS.includes(date.getDay());
            return (
              <button
                key={date.toISOString()}
                type="button"
                onClick={() => setSelectedDate(date)}
                className={`relative min-h-[52px] border px-1 py-1.5 text-center transition-colors ${
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : isCurrentDay
                      ? 'border-primary/60 bg-primary/10 text-foreground'
                      : isBlocked
                        ? 'border-destructive/30 bg-destructive/10 text-destructive'
                        : isWeeklyOff
                          ? 'border-dashed border-border bg-secondary/20 text-muted-foreground'
                          : 'border-border bg-secondary/30 text-foreground hover:bg-secondary/50'
                }`}
              >
                <p className={`text-[10px] font-semibold uppercase tracking-wide ${active ? 'text-primary-foreground/80' : isCurrentDay ? 'text-primary' : isBlocked ? 'text-destructive/70' : 'text-muted-foreground'}`}>
                  {dayNames[date.getDay()]}
                </p>
                <p className={`text-base font-semibold leading-tight tabular-nums ${isBlocked && !active ? 'line-through' : ''}`}>{format(date, 'd')}</p>
              </button>
            );
          })}
        </div>

      </div>

      {(isDayOff || isBlockedDate) && (
        <div className="flex items-center justify-between gap-3 border border-border bg-secondary/40 px-4 py-3">
          <span className="text-sm text-muted-foreground">
            {isBlockedDate
              ? (lang === 'en' ? 'This day is closed' : 'Этот день закрыт')
              : (lang === 'en' ? 'Weekend — closed for clients, open for you' : 'Выходной — клиенты не видят, но вы можете добавлять')
            }
          </span>
          {isBlockedDate && (
            <button
              onClick={toggleBlockedDate}
              className="inline-flex h-9 shrink-0 items-center border border-foreground px-3 text-xs font-semibold text-foreground hover:bg-foreground hover:text-background transition-colors"
            >
              {lang === 'en' ? 'Open' : 'Открыть'}
            </button>
          )}
        </div>
      )}
      </div>

      <section className={`space-y-3 ${wideCalendar ? "mt-0" : "mt-4"}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
            <h3 className={`text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground ${wideCalendar ? "hidden" : ""}`}>{lang === 'en' ? 'Day calendar' : 'Календарь дня'}</h3>
            <div role="group" aria-label={lang === 'en' ? 'Calendar view' : 'Вид календаря'} className={`${wideCalendar ? "flex" : "hidden"} border border-border bg-card p-1 gap-1`}>
              <Button size="sm" variant={calendarView === 'week' ? 'default' : 'ghost'} aria-pressed={calendarView === 'week'} onClick={() => { setCalendarView('week'); setOpenEntryId(null); }}>{lang === 'en' ? 'Week' : 'Неделя'}</Button>
              <Button size="sm" variant={calendarView === 'day' ? 'default' : 'ghost'} aria-pressed={calendarView === 'day'} onClick={() => { setCalendarView('day'); setOpenEntryId(null); }}>{lang === 'en' ? 'Day' : 'День'}</Button>
            </div>
          </div>
          {!isBlockedDate && (
            <button
              onClick={toggleBlockedDate}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 border border-border px-3 text-xs font-semibold text-muted-foreground hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive transition-colors"
            >
              <Ban className="h-3.5 w-3.5" />
              {lang === 'en' ? 'Close day' : 'Закрыть день'}
            </button>
          )}
        </div>

        <p className="trainer-calendar-landscape-hint hidden text-xs text-muted-foreground">{lang === 'en' ? 'Tap a day or event to open the detailed day view.' : 'Нажмите на день или запись, чтобы открыть подробное расписание дня.'}</p>
        {calendarView === 'week' && <div className={wideCalendar ? '' : 'hidden'}>
          <WeekCalendar lang={lang} days={weekCalendarDays} slots={slots} selectedDate={selectedDate}
            onOpenDay={(date, entryId) => { setSelectedDate(date); setOpenEntryId(entryId || null); setCalendarView('day'); }}
            onSelectTime={(date, time) => { setSelectedDate(date); setShowBlockModal(time); }} />
        </div>}
        <div className={wideCalendar && calendarView === 'week' ? 'hidden' : ''}>
        <DayTimeline
          initialExpandedId={openEntryId}
          lang={lang}
          slots={slots}
          entries={timelineEntries}
          isToday={selectedDateStr === format(new Date(), 'yyyy-MM-dd')}
          onDecideEntry={(entry, decision) => {
            if (entry.id.startsWith('guest:')) decideGuestBooking(entry.id.slice(6), decision);
          }}
          onDeleteEntry={(entry) => {
            if (entry.id.startsWith('guest:')) {
              deleteGuestBooking(entry.id.slice(6));
              return;
            }
            const session = daySessions.find((s) => s.id === entry.id);
            const block = dayBlocks.find((b) => b.id === entry.id);
            if (session) deleteOneOffSession(session);
            if (block) deleteBlockSeries(block);
          }}
          onDeleteEntryDay={(entry) => {
            if (entry.id.startsWith('guest:')) {
              deleteGuestBooking(entry.id.slice(6));
              return;
            }
            const session = daySessions.find((s) => s.id === entry.id);
            const block = dayBlocks.find((b) => b.id === entry.id);
            if (session) deleteRecurringForDay(session);
            if (block) deleteBlockForDay(block);
          }}
          onDeleteEntrySeries={(entry) => {
            if (entry.id.startsWith('guest:')) {
              deleteGuestBooking(entry.id.slice(6));
              return;
            }
            const session = daySessions.find((s) => s.id === entry.id);
            const block = dayBlocks.find((b) => b.id === entry.id);
            if (session) deleteRecurringSeries(session);
            if (block) deleteBlockSeries(block);
          }}
          onSelectTime={(time) => {
            setShowBlockModal(time);
          }}
          onMoveEntryDay={async (entry, newTime) => {
            if (entry.id.startsWith('guest:')) {
              const { error } = await supabase.from('guest_bookings').update({ session_time: newTime }).eq('id', entry.id.slice(6)).select('id').single();
              if (error) throw error;
              await fetchGuestBookings();
              toast({ title: lang === 'en' ? 'Time updated' : 'Время обновлено' });
              return;
            }
            const session = daySessions.find((s) => s.id === entry.id);
            const block = dayBlocks.find((b) => b.id === entry.id);

            if (session && session.is_recurring) {
              await moveRecurringDay(
                async () => {
                  const { data, error } = await supabase.from('scheduled_sessions').insert({
                    user_id: session.user_id, trainer_user_id: session.trainer_user_id,
                    session_date: selectedDateStr, session_time: newTime, is_recurring: false,
                    duration_minutes: session.duration_minutes, notes: session.notes, package_id: session.package_id,
                  }).select('id').single();
                  if (error) throw error;
                  return data.id;
                },
                async () => {
                  const { error } = await supabase.from('scheduled_sessions').update({
                    recurring_exceptions: [...new Set([...(session.recurring_exceptions || []), selectedDateStr])],
                  }).eq('id', session.id).select('id').single();
                  if (error) throw error;
                },
                async (id) => {
                  const { error } = await supabase.from('scheduled_sessions').delete().eq('id', id).select('id').single();
                  if (error) throw error;
                },
              );
              await fetchSessions();
              onSessionChange?.();
            } else if (block && block.is_recurring) {
              await moveRecurringDay(
                async () => {
                  const { data, error } = await supabase.from('trainer_blocks').insert({
                    trainer_user_id: block.trainer_user_id, block_type: block.block_type, title: block.title,
                    block_date: selectedDateStr, block_time: newTime, duration_minutes: block.duration_minutes, is_recurring: false,
                  }).select('id').single();
                  if (error) throw error;
                  return data.id;
                },
                async () => {
                  const { error } = await supabase.from('trainer_blocks').update({
                    recurring_exceptions: [...new Set([...(block.recurring_exceptions || []), selectedDateStr])],
                  }).eq('id', block.id).select('id').single();
                  if (error) throw error;
                },
                async (id) => {
                  const { error } = await supabase.from('trainer_blocks').delete().eq('id', id).select('id').single();
                  if (error) throw error;
                },
              );
              await fetchBlocks();
            } else { throw new Error('Event no longer exists'); }

            toast({ title: lang === 'en' ? 'Time updated for this day' : 'Время обновлено на этот день' });
            if (session) {
              showNotifyPrompt(session, 'session_moved', sessionMoved({ date: selectedDateStr, newTime, variant: 'rescheduled' }));
            }
          }}
          onMoveEntry={async (entry, newTime) => {
            if (entry.id.startsWith('guest:')) {
              const { error } = await supabase.from('guest_bookings').update({ session_time: newTime }).eq('id', entry.id.slice(6)).select('id').single();
              if (error) throw error;
              await fetchGuestBookings();
              toast({ title: lang === 'en' ? 'Time updated' : 'Время обновлено' });
              return;
            }
            const session = daySessions.find((s) => s.id === entry.id);
            const block = dayBlocks.find((b) => b.id === entry.id);

            if (session) {
              const { error } = await supabase.from('scheduled_sessions').update(
                session.is_recurring ? { recurrence_time: newTime } : { session_time: newTime },
              ).eq('id', session.id).select('id').single();
              if (error) throw error;
              await fetchSessions();
              onSessionChange?.();
            } else if (block) {
              const { error } = await supabase.from('trainer_blocks').update({ block_time: newTime }).eq('id', block.id).select('id').single();
              if (error) throw error;
              await fetchBlocks();
            } else { throw new Error('Event no longer exists'); }

            toast({ title: lang === 'en' ? 'Time updated' : 'Время обновлено' });
            if (session) {
              showNotifyPrompt(session, 'session_moved', sessionMoved({ date: selectedDateStr, newTime, wholeSeries: session.is_recurring, variant: 'time-changed' }));
            }
          }}
        />
        </div>
      </section>

      {showBlockModal !== null && (
        <TrainerBlockModal
          lang={lang}
          hour={parseInt(showBlockModal.split(':')[0] || '9', 10)}
          initialTime={showBlockModal}
          date={selectedDateStr}
          dayOfWeek={dayOfWeek}
          clients={clients}
          onClose={() => setShowBlockModal(null)}
          onSaveBlock={saveBlock}
          onAddSession={onAddSessionFromModal}
          onCreateClient={createOfflineClient}

        />
      )}

      <ScheduleNotifyPrompt lang={lang} notice={notifyPrompt} onClose={() => setNotifyPrompt(null)} />
    </div>
  );
};

export default TrainerCalendar;
