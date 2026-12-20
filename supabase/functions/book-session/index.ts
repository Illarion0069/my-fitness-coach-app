import { notifyClient } from "../_shared/clientNotify.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { blockedResponse } from "../_shared/ipBlock.ts";
import { isAssignedClient } from "../_shared/clientAccess.ts";
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";
import { findUnlimitedFor, isUnlimited, UNLIMITED_LEDGER_REASON, UNLIMITED_TYPE } from "../_shared/unlimitedMembership.ts";
import { buildGuestMail, guestKindFromNotes, guestLang, nextGuestStatus, normalizeGuestEmail, type GuestMailEvent } from "../_shared/guestBookingMail.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const DEFAULT_DURATION = 60;
const MAX_CLIENTS_PER_SLOT = 2;

type PackageRow = {
  id: string;
  user_id: string;
  total_sessions: number;
  used_sessions: number;
  is_active: boolean;
  expires_at: string | null;
  package_type?: string | null;
  activated_at?: string | null;
};

type SessionRow = {
  id: string;
  user_id: string;
  session_date: string;
  session_time: string | null;
  is_recurring: boolean;
  recurrence_day: number | null;
  recurrence_time: string | null;
  package_id: string | null;
  notes: string | null;
};

const timeToMinutes = (value: string): number => {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + (minutes || 0);
};

const countOverlapping = (
  slotStart: number,
  slotDuration: number,
  bookedSessions: { start: number; duration: number }[]
): number => {
  const slotEnd = slotStart + slotDuration;
  let count = 0;

  for (const booked of bookedSessions) {
    const bookedEnd = booked.start + booked.duration;
    if (slotStart < bookedEnd && booked.start < slotEnd) count += 1;
  }

  return count;
};

const isSlotBlocked = (
  slotStart: number,
  slotDuration: number,
  blocks: { start: number; duration: number }[]
): boolean => {
  const slotEnd = slotStart + slotDuration;
  return blocks.some((block) => {
    const blockEnd = block.start + block.duration;
    return slotStart < blockEnd && block.start < slotEnd;
  });
};

Deno.serve(async (req) => {
  { const __b = blockedResponse(req, corsHeaders); if (__b) return __b; }
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const supabase = createClient(supabaseUrl, serviceKey);
    const body = await req.json();
    const { action } = body;
    const authHeader = req.headers.get('Authorization');

    const getAuthUser = async () => {
      if (!authHeader?.startsWith('Bearer ')) return null;
      const authClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user } } = await authClient.auth.getUser();
      return user;
    };

    const isTrainer = async (userId: string) => {
      const { data } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .eq('role', 'trainer')
        .maybeSingle();
      return !!data;
    };

    const getTrainerInfo = async () => {
      const { data: trainers } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'trainer')
        .limit(1);

      const trainerId = trainers?.[0]?.user_id;
      if (!trainerId) return null;

      let workStart = 7;
      let workEnd = 19;
      let daysOff: number[] = [0];
      let blockedDates: string[] = [];

      const { data: hours } = await supabase
        .from('trainer_working_hours')
        .select('work_start_hour, work_end_hour, days_off, blocked_dates')
        .eq('trainer_user_id', trainerId)
        .maybeSingle();

      if (hours) {
        workStart = hours.work_start_hour;
        workEnd = hours.work_end_hour;
        daysOff = hours.days_off || [0];
        blockedDates = ((hours as any).blocked_dates || []).map(String);
      }

      return { trainerId, workStart, workEnd, daysOff, blockedDates };
    };

    const getLatestValidPackage = async (userId: string): Promise<PackageRow | null> => {
      const { data: packages } = await supabase
        .from('client_packages')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true)
        .eq('package_type', 'sessions')
        .order('created_at', { ascending: false });

      if (!packages) return null;

      for (const pkg of packages as PackageRow[]) {
        if (pkg.expires_at && new Date(pkg.expires_at) < new Date()) {
          await supabase.from('client_packages').update({ is_active: false }).eq('id', pkg.id);
          continue;
        }

        if (pkg.used_sessions < pkg.total_sessions) {
          return pkg;
        }

        await supabase.from('client_packages').update({ is_active: false }).eq('id', pkg.id);
      }

      return null;
    };

    /** Unlimited membership that covers the session's own date; null when none does. */
    const getUnlimitedFor = async (userId: string, sessionDate: string): Promise<PackageRow | null> => {
      const { data } = await supabase
        .from('client_packages')
        .select('*')
        .eq('user_id', userId)
        .eq('package_type', UNLIMITED_TYPE)
        .order('created_at', { ascending: false });
      return findUnlimitedFor((data || []) as PackageRow[], sessionDate);
    };

    /**
     * What pays for a session on this date: an Unlimited membership valid on that
     * date first, otherwise the newest session package with a balance.
     */
    const resolveEntitlement = async (userId: string, sessionDate: string): Promise<PackageRow | null> =>
      (await getUnlimitedFor(userId, sessionDate)) ?? (await getLatestValidPackage(userId));

    const getBookedSessions = async (date: string, dayOfWeek: number) => {
      const { data: oneOff } = await supabase
        .from('scheduled_sessions')
        .select('session_time, duration_minutes')
        .eq('session_date', date)
        .eq('is_recurring', false);

      const { data: recurring } = await supabase
        .from('scheduled_sessions')
        .select('recurrence_time, duration_minutes, recurring_exceptions, recurrence_end_date, session_date')
        .eq('is_recurring', true)
        .eq('recurrence_day', dayOfWeek);

      const booked: { start: number; duration: number }[] = [];
      (oneOff || []).forEach((session) => {
        if (session.session_time) {
          booked.push({
            start: timeToMinutes(session.session_time.slice(0, 5)),
            duration: session.duration_minutes || DEFAULT_DURATION,
          });
        }
      });

      (recurring || []).forEach((session) => {
        if (session.recurring_exceptions?.includes(date)) return;
        // Skip recurrences that haven't started yet or have already ended
        if (session.session_date && session.session_date > date) return;
        if (session.recurrence_end_date && session.recurrence_end_date < date) return;
        if (session.recurrence_time) {
          booked.push({
            start: timeToMinutes(session.recurrence_time.slice(0, 5)),
            duration: session.duration_minutes || DEFAULT_DURATION,
          });
        }
      });

      // Guest bookings also hold a slot (pending or confirmed)
      const { data: guests } = await supabase
        .from('guest_bookings')
        .select('session_time')
        .eq('session_date', date)
        .in('status', ['pending', 'confirmed']);
      (guests || []).forEach((g: any) => {
        if (g.session_time) {
          booked.push({
            start: timeToMinutes(g.session_time.slice(0, 5)),
            duration: DEFAULT_DURATION,
          });
        }
      });



      return booked;
    };

    const getTrainerBlocks = async (date: string, dayOfWeek: number) => {
      const { data: oneOff } = await supabase
        .from('trainer_blocks')
        .select('block_time, duration_minutes')
        .eq('block_date', date)
        .eq('is_recurring', false);

      const { data: recurring } = await supabase
        .from('trainer_blocks')
        .select('block_time, duration_minutes, recurring_exceptions')
        .eq('is_recurring', true)
        .eq('recurrence_day', dayOfWeek);

      const blocks: { start: number; duration: number }[] = [];
      (oneOff || []).forEach((block) => {
        if (block.block_time) {
          blocks.push({
            start: timeToMinutes(block.block_time.slice(0, 5)),
            duration: block.duration_minutes || DEFAULT_DURATION,
          });
        }
      });

      (recurring || []).forEach((block) => {
        if (block.recurring_exceptions?.includes(date)) return;
        if (block.block_time) {
          blocks.push({
            start: timeToMinutes(block.block_time.slice(0, 5)),
            duration: block.duration_minutes || DEFAULT_DURATION,
          });
        }
      });

      return blocks;
    };

    if (action === 'getSlots') {
      const { date } = body;
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return new Response(JSON.stringify({ error: 'Invalid date' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const forceClientView = body?.forceClientView === true;
      const requester = await getAuthUser();
      const trainerViewEnabled = requester ? (await isTrainer(requester.id)) && !forceClientView : false;
      const trainer = await getTrainerInfo();
      if (!trainer) {
        return new Response(JSON.stringify({ slots: [], sessionDuration: DEFAULT_DURATION }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const dayOfWeek = new Date(`${date}T12:00:00`).getDay();
      if ((trainer.daysOff.includes(dayOfWeek) || trainer.blockedDates.includes(date)) && !trainerViewEnabled) {
        return new Response(JSON.stringify({ slots: [], sessionDuration: DEFAULT_DURATION, dayOff: true }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const bookedSessions = await getBookedSessions(date, dayOfWeek);
      const trainerBlocks = await getTrainerBlocks(date, dayOfWeek);
      const cyprusNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Nicosia' }));
      const cyprusToday = `${cyprusNow.getFullYear()}-${String(cyprusNow.getMonth() + 1).padStart(2, '0')}-${String(cyprusNow.getDate()).padStart(2, '0')}`;
      const isToday = date === cyprusToday;
      const currentMinutes = isToday ? cyprusNow.getHours() * 60 + cyprusNow.getMinutes() : -1;

      const slots: { time: string; available: boolean; booked: number }[] = [];
      for (let hour = trainer.workStart; hour <= trainer.workEnd; hour += 1) {
        const time = `${String(hour).padStart(2, '0')}:00`;
        const slotMinutes = hour * 60;
        const bookedCount = countOverlapping(slotMinutes, DEFAULT_DURATION, bookedSessions);
        const blocked = isSlotBlocked(slotMinutes, DEFAULT_DURATION, trainerBlocks);
        const isPast = isToday && slotMinutes <= currentMinutes;
        const available = isPast
          ? false
          : trainerViewEnabled
            ? bookedCount < MAX_CLIENTS_PER_SLOT && !blocked
            : bookedCount === 0 && !blocked;

        slots.push({ time, available, booked: trainerViewEnabled ? bookedCount : 0 });
      }

      return new Response(JSON.stringify({
        slots,
        sessionDuration: DEFAULT_DURATION,
        maxPerSlot: trainerViewEnabled ? MAX_CLIENTS_PER_SLOT : 1,
        timezone: 'Asia/Nicosia',
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'trainerBook') {
      console.log('[trainerBook] request received');
      const user = await getAuthUser();
      if (!user || !(await isTrainer(user.id))) {
        console.log('[trainerBook] forbidden, user:', user?.id);
        return new Response(JSON.stringify({ error: 'Forbidden: trainer only' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { client_user_id, date, time } = body;
      if (!client_user_id || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || (time && !/^\d{2}:\d{2}$/.test(time))) {
        return new Response(JSON.stringify({ error: 'Invalid booking payload' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const trainer = await getTrainerInfo();
      if (!trainer) {
        return new Response(JSON.stringify({ error: 'No trainer found' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (trainer.trainerId !== user.id || !(await isAssignedClient(supabase, user.id, client_user_id))) {
        return new Response(JSON.stringify({ error: 'Forbidden: client is not assigned to this trainer' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (time) {
        const dayOfWeek = new Date(`${date}T12:00:00`).getDay();
        const bookedSessions = await getBookedSessions(date, dayOfWeek);
        const trainerBlocks = await getTrainerBlocks(date, dayOfWeek);
        const requestedMinutes = timeToMinutes(time);

        if (isSlotBlocked(requestedMinutes, DEFAULT_DURATION, trainerBlocks)) {
          return new Response(JSON.stringify({ error: 'Slot is blocked by trainer' }), {
            status: 409,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        if (countOverlapping(requestedMinutes, DEFAULT_DURATION, bookedSessions) >= MAX_CLIENTS_PER_SLOT) {
          return new Response(JSON.stringify({ error: 'Slot is not available' }), {
            status: 409,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
      }

      const pkg = await resolveEntitlement(client_user_id, date);
      console.log('[trainerBook] package for', client_user_id, pkg ? (isUnlimited(pkg) ? `id=${pkg.id} UNLIMITED` : `id=${pkg.id} used=${pkg.used_sessions}/${pkg.total_sessions}`) : 'NONE (no-package session)');

      const { data: createdSession, error: insertError } = await supabase
        .from('scheduled_sessions')
        .insert({
          user_id: client_user_id,
          trainer_user_id: trainer.trainerId,
          session_date: date,
          session_time: time,
          is_recurring: false,
          package_id: pkg?.id || null,
        })
        .select('id')
        .single();

      if (insertError) {
        return new Response(JSON.stringify({ error: insertError.message }), {
          status: 409,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // One-off sessions are NOT deducted at booking time.
      // The cron job (deduct-sessions) will deduct on the session day.

      return new Response(JSON.stringify({ success: true, session_id: createdSession.id, hasPackage: !!pkg, unlimited: isUnlimited(pkg) }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'book') {
      const user = await getAuthUser();
      if (!user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { date, time, pendingPayment, selectedPackageSessions, selectedPackagePrice } = body;
      const pendingLabel = body.selectedPackageUnlimited === true
        ? 'Unlimited Personal Training, 30 days'
        : `${selectedPackageSessions || '?'} sessions`;
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !time || !/^\d{2}:\d{2}$/.test(time)) {
        return new Response(JSON.stringify({ error: 'Invalid booking payload' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const trainer = await getTrainerInfo();
      if (!trainer) {
        return new Response(JSON.stringify({ error: 'No trainer found' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const dayOfWeek = new Date(`${date}T12:00:00`).getDay();
      if (trainer.daysOff.includes(dayOfWeek) || trainer.blockedDates.includes(date)) {
        return new Response(JSON.stringify({ error: 'Cannot book on a day off' }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const requestedMinutes = timeToMinutes(time);
      const workStartMinutes = trainer.workStart * 60;
      const latestStartMinutes = trainer.workEnd * 60;
      if (requestedMinutes < workStartMinutes || requestedMinutes > latestStartMinutes) {
        return new Response(JSON.stringify({ error: 'Time outside working hours' }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const bookedSessions = await getBookedSessions(date, dayOfWeek);
      const trainerBlocks = await getTrainerBlocks(date, dayOfWeek);
      const requesterIsTrainer = await isTrainer(user.id);
      const maxAllowed = requesterIsTrainer ? MAX_CLIENTS_PER_SLOT : 1;

      // Restrict regular clients to one booking per day (to keep slots open for everyone).
      // Trainers bypass this via trainerBook action.
      if (!requesterIsTrainer) {
        const { data: sameDayOneOff } = await supabase
          .from('scheduled_sessions')
          .select('id')
          .eq('user_id', user.id)
          .eq('session_date', date)
          .eq('is_recurring', false)
          .limit(1);

        const { data: sameDayRecurring } = await supabase
          .from('scheduled_sessions')
          .select('id, recurring_exceptions, recurrence_end_date, session_date')
          .eq('user_id', user.id)
          .eq('is_recurring', true)
          .eq('recurrence_day', dayOfWeek);

        const hasRecurringToday = (sameDayRecurring || []).some(
          (s: any) =>
            !(s.recurring_exceptions || []).includes(date) &&
            (!s.session_date || s.session_date <= date) &&
            (!s.recurrence_end_date || s.recurrence_end_date >= date)
        );

        if ((sameDayOneOff && sameDayOneOff.length > 0) || hasRecurringToday) {
          return new Response(JSON.stringify({
            error: 'one_per_day',
            message: 'У тебя уже есть запись на этот день 🙌 Мы стараемся сохранить места для всех, поэтому вторая тренировка в один день — только по согласованию с тренером напрямую. Напиши в WhatsApp или Telegram, и мы что-нибудь придумаем.',
          }), {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
      }

      if (isSlotBlocked(requestedMinutes, DEFAULT_DURATION, trainerBlocks)) {
        return new Response(JSON.stringify({ error: 'Slot is blocked by trainer' }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (countOverlapping(requestedMinutes, DEFAULT_DURATION, bookedSessions) >= maxAllowed) {
        return new Response(JSON.stringify({ error: 'Slot is not available' }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const pkg = await resolveEntitlement(user.id, date);
      const underUnlimited = isUnlimited(pkg);
      if (!pkg && !pendingPayment) {
        return new Response(JSON.stringify({ error: 'No active package with remaining sessions', requiresPayment: true }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data: session, error: insertError } = await supabase
        .from('scheduled_sessions')
        .insert({
          user_id: user.id,
          trainer_user_id: trainer.trainerId,
          session_date: date,
          session_time: time,
          is_recurring: false,
          package_id: pkg?.id || null,
          // Booking only reserves the slot. Package balance is deducted by the
          // daily Cyprus-time cron on the actual session date, not in advance.
          is_deducted: false,
          deducted_at: null,
          notes: pendingPayment && !underUnlimited ? `⏳ PENDING PAYMENT: ${pendingLabel} (${selectedPackagePrice || '?'}€)` : null,
        })
        .select('*')
        .single();

      if (insertError) {
        return new Response(JSON.stringify({ error: insertError.message }), {
          status: 409,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Trainer gets Telegram; the client confirmation always uses email.
      try {
        const telegramToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
        const chatId = Deno.env.get('TELEGRAM_CHAT_ID');
        const { data: profile } = await supabase.from('profiles').select('full_name').eq('user_id', user.id).maybeSingle();
        const clientName = profile?.full_name || 'Unknown';
        const dateFormatted = new Date(`${date}T12:00:00`).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
        const paymentNote = underUnlimited
          ? '\n♾ Безлимитный абонемент'
          : pendingPayment ? `\n💳 Ожидает оплату: ${pendingLabel} (${selectedPackagePrice || '?'}€)` : '';

        if (telegramToken && chatId) {
          const trainerMsg = `📋 *Новая запись от клиента*\n\n👤 ${clientName}\n📅 ${dateFormatted}\n🕐 ${time}${paymentNote}`;
          await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: trainerMsg, parse_mode: 'Markdown' }),
          });
        }

        const clientMsg = `✅ *Запись подтверждена!*\n\n📅 ${dateFormatted}\n🕐 ${time}\n📍 Eleftherias 119, Limassol\n\nЖду тебя на тренировке 💪\n\n${underUnlimited
          ? 'У тебя безлимитный абонемент: отменить запись можно в любой момент до начала, без штрафов и списаний.'
          : 'Если нужно отменить — сделай это минимум за 24 часа в личном кабинете.'}`;
        const via = await notifyClient(supabase, user.id, { message: clientMsg, idempotencyKey: `booking-confirm-${session?.id}` });
        console.log('[book] client confirmation via', via ?? 'no confirmed email');
      } catch (e) {
        console.error('Booking notification failed:', e);
      }


      return new Response(JSON.stringify({ success: true, session_id: session.id, pendingPayment: !!pendingPayment && !underUnlimited, unlimited: underUnlimited }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'cancel') {
      const user = await getAuthUser();
      if (!user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { session_id } = body;
      if (!session_id) {
        return new Response(JSON.stringify({ error: 'session_id required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data: session } = await supabase
        .from('scheduled_sessions')
        .select('*')
        .eq('id', session_id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (!session) {
        return new Response(JSON.stringify({ error: 'Session not found' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      await supabase.from('scheduled_sessions').delete().eq('id', session_id);

      const isPendingPayment = session.notes?.includes('PENDING PAYMENT');

      // Refund only if this session was actually deducted (cron ran on training day).
      // Future / not-yet-deducted sessions must NOT refund — nothing was charged.
      // A session held under an Unlimited membership was never charged: nothing to
      // return, and no other package may be credited for it.
      const { data: unlimitedEntry } = await supabase
        .from('session_ledger')
        .select('id')
        .eq('session_id', session_id)
        .eq('reason', UNLIMITED_LEDGER_REASON)
        .limit(1);
      const wasUnlimited = (unlimitedEntry || []).length > 0;

      if (!wasUnlimited && !session.is_recurring && !isPendingPayment && session.is_deducted === true) {
        const refundKey = `client_cancel_${session_id}`;

        // Idempotency: skip if a refund for this session was already written.
        const { data: existingRefund } = await supabase
          .from('session_ledger')
          .select('id')
          .eq('idempotency_key', refundKey)
          .limit(1);

        if (!existingRefund || existingRefund.length === 0) {
          // Find the actual deduct ledger row to know which package to credit back.
          const { data: deductEntry } = await supabase
            .from('session_ledger')
            .select('package_id')
            .eq('session_id', session_id)
            .eq('reason', 'cron_deduct')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          const packageId = deductEntry?.package_id || session.package_id;
          if (packageId) {
            const { data: pkg } = await supabase
              .from('client_packages')
              .select('id,used_sessions,total_sessions,is_active,package_type')
              .eq('id', packageId)
              .maybeSingle();

            if (pkg && !isUnlimited(pkg) && pkg.used_sessions > 0) {
              const newUsed = pkg.used_sessions - 1;
              const updates: Record<string, unknown> = { used_sessions: newUsed };
              if (!pkg.is_active && newUsed < pkg.total_sessions) updates.is_active = true;

              const { data: locked } = await supabase
                .from('client_packages')
                .update(updates)
                .eq('id', pkg.id)
                .eq('used_sessions', pkg.used_sessions)
                .select('id');

              if (locked && locked.length > 0) {
                await supabase.from('session_ledger').insert({
                  user_id: user.id,
                  package_id: pkg.id,
                  delta: -1,
                  reason: 'client_cancel',
                  session_id,
                  used_before: pkg.used_sessions,
                  used_after: newUsed,
                  idempotency_key: refundKey,
                });
              }
            }
          }
        }
      }

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'guestLead') {
      const { date, time, guest_name, guest_phone } = body;
      const phone = String(guest_phone || '').slice(0, 30);
      const digits = phone.replace(/\D/g, '');
      if (digits.length < 7 || !/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || !/^\d{2}:\d{2}$/.test(String(time))) {
        return new Response(JSON.stringify({ error: 'Invalid payload' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const name = String(guest_name || '').replace(/[*_`\[\]]/g, '').slice(0, 80) || '—';
      try {
        const telegramToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
        const chatId = Deno.env.get('TELEGRAM_CHAT_ID');
        if (telegramToken && chatId) {
          const dateFormatted = new Date(`${date}T12:00:00`).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
          const msg = `⏳ Человек выбирает время записи\n\n👤 ${name}\n📞 ${phone}\n📅 ${dateFormatted} · ${time}\n\nОставил телефон, но ещё не нажал «Записаться». Если запись не придёт в ближайшие минуты — можно ему написать.`;
          await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: msg }),
          });
        }
      } catch (e) {
        console.error('Lead notification failed:', e);
      }
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const sendGuestMail = async (event: GuestMailEvent, row: any): Promise<boolean> => {
      const to = normalizeGuestEmail(row.guest_email);
      if (!to) return false;
      try {
        const mail = buildGuestMail(event, {
          guest_name: row.guest_name,
          session_date: row.session_date,
          session_time: row.session_time,
          kind: guestKindFromNotes(row.notes),
        }, guestLang(row.guest_lang));
        const result = await sendTemplateEmail('client-notification', to, {
          templateData: { subject: mail.subject, heading: mail.heading, lines: mail.lines, lang: mail.lang, action: mail.action },
          idempotencyKey: `guest-booking-${event}-${row.id}`,
        });
        return result.sent === true;
      } catch (e) {
        console.error(`[guest mail ${event}] failed:`, e);
        return false;
      }
    };

    // Trainer confirms or declines a guest request; the guest gets a letter.
    if (action === 'guestDecision') {
      const user = await getAuthUser();
      if (!user || !(await isTrainer(user.id))) {
        return new Response(JSON.stringify({ error: 'Forbidden: trainer only' }), {
          status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const bookingId = typeof body.booking_id === 'string' ? body.booking_id : '';
      if (!/^[0-9a-f-]{36}$/i.test(bookingId) || !['confirm', 'reject'].includes(body.decision)) {
        return new Response(JSON.stringify({ error: 'Invalid payload' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { data: row } = await supabase
        .from('guest_bookings')
        .select('id, guest_name, guest_email, guest_lang, session_date, session_time, notes, status')
        .eq('id', bookingId)
        .eq('trainer_user_id', user.id)
        .maybeSingle();
      if (!row) {
        return new Response(JSON.stringify({ error: 'not_found' }), {
          status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const next = nextGuestStatus(row.status, body.decision);
      if (!next) {
        return new Response(JSON.stringify({ error: 'already_decided', status: row.status }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { data: updated, error: updateError } = await supabase
        .from('guest_bookings')
        .update({ status: next })
        .eq('id', row.id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle();
      if (updateError || !updated) {
        return new Response(JSON.stringify({ error: 'already_decided' }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const emailed = await sendGuestMail(next === 'confirmed' ? 'confirmed' : 'declined', row);
      return new Response(JSON.stringify({ success: true, status: next, emailed, has_email: !!normalizeGuestEmail(row.guest_email) }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'guestBook') {
      const { date, time, guest_name, guest_phone } = body;
      const kindLabel = body.kind === 'session' ? 'Тренировка 100€' : 'Знакомство-консультация 50€';
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !time || !/^\d{2}:\d{2}$/.test(time)) {
        return new Response(JSON.stringify({ error: 'Invalid booking payload' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (!guest_name?.trim() || !guest_phone?.trim()) {
        return new Response(JSON.stringify({ error: 'Name and phone required' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      // Email is optional on the server so an older open page can still book;
      // the current form always sends it. A malformed address is refused.
      const guestEmail = normalizeGuestEmail(body.guest_email);
      if (body.guest_email && !guestEmail) {
        return new Response(JSON.stringify({ error: 'invalid_email' }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const mailLang = guestLang(body.lang);

      const trainer = await getTrainerInfo();
      if (!trainer) {
        return new Response(JSON.stringify({ error: 'No trainer found' }), {
          status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const dayOfWeek = new Date(`${date}T12:00:00`).getDay();
      if (trainer.daysOff.includes(dayOfWeek) || trainer.blockedDates.includes(date)) {
        return new Response(JSON.stringify({ error: 'Cannot book on a day off' }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const requestedMinutes = timeToMinutes(time);
      const workStartMinutes = trainer.workStart * 60;
      const latestStartMinutes = trainer.workEnd * 60;
      if (requestedMinutes < workStartMinutes || requestedMinutes > latestStartMinutes) {
        return new Response(JSON.stringify({ error: 'Time outside working hours' }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const bookedSessions = await getBookedSessions(date, dayOfWeek);
      const trainerBlocks = await getTrainerBlocks(date, dayOfWeek);

      if (isSlotBlocked(requestedMinutes, DEFAULT_DURATION, trainerBlocks)) {
        return new Response(JSON.stringify({ error: 'Slot is blocked' }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (countOverlapping(requestedMinutes, DEFAULT_DURATION, bookedSessions) >= 1) {
        return new Response(JSON.stringify({ error: 'Slot is not available' }), {
          status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // De-duplicate by normalized phone (digits only, last 9 digits)
      const normalizePhone = (p: string) => p.replace(/\D/g, '').slice(-9);
      const phoneNorm = normalizePhone(guest_phone);
      const todayStr = new Date().toISOString().split('T')[0];

      const { data: mine } = await supabase
        .from('guest_bookings')
        .select('id, session_date, session_time, guest_phone, status')
        .in('status', ['pending', 'confirmed'])
        .gte('session_date', todayStr);
      const myBookings = (mine || []).filter((g: any) => normalizePhone(g.guest_phone) === phoneNorm);
      const dup = myBookings.find((g: any) => g.session_date === date && g.session_time?.slice(0, 5) === time);
      if (dup) {
        return new Response(JSON.stringify({
          error: 'duplicate_slot',
          existing: { date: dup.session_date, time: dup.session_time?.slice(0, 5) },
        }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      // Bookings on other dates/times are always allowed (flexible booking).



      const { data: guestRow, error: insertError } = await supabase
        .from('guest_bookings')
        .insert({
          guest_name: String(guest_name).trim().slice(0, 80),
          guest_phone: String(guest_phone).trim().slice(0, 30),
          guest_email: guestEmail,
          guest_lang: mailLang,
          session_date: date,
          session_time: time,
          trainer_user_id: trainer.trainerId,
          status: 'pending',
          notes: kindLabel,
        })
        .select('id')
        .single();


      if (insertError) {
        return new Response(JSON.stringify({ error: insertError.message }), {
          status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Letter to the guest: request received, payment link, waits for the trainer.
      let emailed = false;
      if (guestEmail && guestRow?.id) {
        emailed = await sendGuestMail('received', {
          id: guestRow.id, guest_name: String(guest_name), guest_email: guestEmail, guest_lang: mailLang,
          session_date: date, session_time: time, notes: kindLabel,
        });
      }

      // Send Telegram notification to trainer
      try {
        const telegramToken = Deno.env.get('TELEGRAM_BOT_TOKEN');
        const chatId = Deno.env.get('TELEGRAM_CHAT_ID');
        if (telegramToken && chatId) {
          const dateFormatted = new Date(`${date}T12:00:00`).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
          const msg = `🆕 *Новая гостевая запись!*\n\n👤 ${guest_name.trim()}\n📞 ${guest_phone.trim()}${guestEmail ? `\n✉️ ${guestEmail}` : ''}\n📅 ${dateFormatted}\n🕐 ${time}\n💶 ${kindLabel}\n\n⚠️ Клиент не зарегистрирован. Подтвердите или отклоните запись в календаре.`;
          await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: msg, parse_mode: 'Markdown' }),
          });
        }
      } catch (e) {
        console.error('Telegram notification failed:', e);
      }

      return new Response(JSON.stringify({ success: true, booking_id: guestRow?.id, emailed }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'mySessions') {
      const user = await getAuthUser();
      if (!user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const today = new Date().toISOString().split('T')[0];
      const { data: sessions } = await supabase
        .from('scheduled_sessions')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_recurring', false)
        .gte('session_date', today)
        .order('session_date', { ascending: true });

      return new Response(JSON.stringify({ sessions: (sessions || []) as SessionRow[] }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Unknown action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
