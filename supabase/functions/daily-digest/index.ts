import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const esc = (s: string) =>
  (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const TZ = "Asia/Nicosia";

// YYYY-MM-DD in Cyprus time
function cyprusDate(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const cronSecret = Deno.env.get("CRON_SECRET");
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const body = await req.json().catch(() => ({}));
    const day: string = typeof body?.date === "string" ? body.date : cyprusDate();
    const dryRun = body?.dry_run === true;

    // Cyprus day boundaries in UTC (Cyprus is UTC+2/+3; use the offset of that day)
    const dayStartUtc = new Date(`${day}T00:00:00+03:00`).toISOString();
    const dayEndUtc = new Date(`${day}T23:59:59.999+03:00`).toISOString();

    const [
      newProfilesRes,
      guestRes,
      nutritionRes,
      photosRes,
      measurementsRes,
      achievementsRes,
      testsRes,
      packagesRes,
    ] = await Promise.all([
      supabase.from("profiles")
        .select("user_id, full_name, preferred_language, created_at")
        .gte("created_at", dayStartUtc).lte("created_at", dayEndUtc),
      supabase.from("guest_bookings")
        .select("guest_name, session_date, session_time, status, created_at")
        .gte("created_at", dayStartUtc).lte("created_at", dayEndUtc),
      supabase.from("nutrition_logs")
        .select("user_id, ai_score, water_ml, ai_analysis, manual_entries")
        .eq("log_date", day),
      supabase.from("food_photos").select("user_id").eq("log_date", day),
      supabase.from("body_measurements").select("user_id").eq("measured_at", day),
      supabase.from("client_achievements")
        .select("user_id, title_ru")
        .gte("earned_at", dayStartUtc).lte("earned_at", dayEndUtc),
      supabase.from("test_results")
        .select("user_id, overall_percentage, test_type")
        .gte("created_at", dayStartUtc).lte("created_at", dayEndUtc),
      supabase.from("client_packages")
        .select("user_id, total_sessions, used_sessions, is_active")
        .eq("is_active", true)
        .eq("package_type", "sessions"),
    ]);

    const newProfiles = newProfilesRes.data ?? [];
    const guests = guestRes.data ?? [];
    const nutrition = nutritionRes.data ?? [];
    const photos = photosRes.data ?? [];
    const measurements = measurementsRes.data ?? [];
    const achievements = achievementsRes.data ?? [];
    const tests = testsRes.data ?? [];
    const packages = packagesRes.data ?? [];
    const ids = Array.from(new Set([
      ...nutrition.map((n: any) => n.user_id),
      ...photos.map((p: any) => p.user_id),
      ...measurements.map((m: any) => m.user_id),
      ...achievements.map((a: any) => a.user_id),
      ...tests.map((t: any) => t.user_id),
      ...packages.map((p: any) => p.user_id),
    ].filter(Boolean)));

    const nameById = new Map<string, string>();
    if (ids.length) {
      const { data: profs } = await supabase
        .from("profiles").select("user_id, full_name").in("user_id", ids);
      for (const p of profs ?? []) nameById.set(p.user_id, p.full_name || "Без имени");
    }
    const nm = (id: string) => esc(nameById.get(id) || "клиент");

    // --- Активность в приложении ---
    const photoByUser = new Map<string, number>();
    for (const p of photos) photoByUser.set(p.user_id, (photoByUser.get(p.user_id) || 0) + 1);

    const nutritionLines = nutrition.map((n: any) => {
      const kcal = Math.round(Number(n?.ai_analysis?.total_calories ?? n?.ai_analysis?.calories ?? 0));
      const ph = photoByUser.get(n.user_id) || 0;
      const parts = [
        kcal ? `${kcal} ккал` : null,
        n.ai_score != null ? `оценка ${n.ai_score}` : null,
        ph ? `${ph} фото` : null,
        n.water_ml ? `${n.water_ml} мл воды` : null,
      ].filter(Boolean).join(", ");
      return `• ${nm(n.user_id)} — ${parts || "запись без данных"}`;
    });

    // Пользователи, которые залили фото, но без записи в дневнике
    for (const [uid, count] of photoByUser) {
      if (!nutrition.some((n: any) => n.user_id === uid)) {
        nutritionLines.push(`• ${nm(uid)} — ${count} фото`);
      }
    }

    // --- Долги ---
    const debts: string[] = [];
    for (const p of packages) {
      const left = (p.total_sessions ?? 0) - (p.used_sessions ?? 0);
      if (left < 0) debts.push(`• ${nm(p.user_id)} — долг ${Math.abs(left)}`);
    }


    const activeUsers = new Set([
      ...nutrition.map((n: any) => n.user_id),
      ...photos.map((p: any) => p.user_id),
      ...measurements.map((m: any) => m.user_id),
      ...tests.map((t: any) => t.user_id),
    ]);

    // ---------- Посещаемость (app_events) ----------
    const [eventsRes, pastEventsRes, staffRes] = await Promise.all([
      supabase.from("app_events")
        .select("user_id, anon_id, event_type, label, device, referrer, created_at")
        .gte("created_at", dayStartUtc).lte("created_at", dayEndUtc)
        .order("created_at", { ascending: true }).limit(20000),
      supabase.from("app_events")
        .select("anon_id, user_id")
        .lt("created_at", dayStartUtc).limit(50000),
      supabase.from("user_roles").select("user_id, role").in("role", ["trainer", "admin"]),
    ]);

    const rawEvents = eventsRes.data ?? [];
    const staffIds = new Set((staffRes.data ?? []).map((r: any) => r.user_id));
    const staffAnon = new Set<string>();
    for (const e of rawEvents) {
      if (e.user_id && staffIds.has(e.user_id) && e.anon_id) staffAnon.add(e.anon_id);
    }
    // Трафик тренера/админа не считаем как посещения клиентов
    // Роботы: без аккаунта, только открытие страниц (ни одного нажатия) и с компьютера Windows/Linux
    const anonActs = new Map<string, { clicks: number; pc: boolean }>();
    for (const e of rawEvents) {
      if (e.user_id || !e.anon_id) continue;
      const a = anonActs.get(e.anon_id) ?? { clicks: 0, pc: false };
      if (e.event_type !== "screen") a.clicks++;
      if (["windows", "linux", "desktop"].includes(e.device)) a.pc = true;
      anonActs.set(e.anon_id, a);
    }
    const botAnon = new Set([...anonActs].filter(([, a]) => a.clicks === 0 && a.pc).map(([id]) => id));
    const events = rawEvents.filter(
      (e: any) => !(e.user_id && staffIds.has(e.user_id)) && !staffAnon.has(e.anon_id) && !botAnon.has(e.anon_id),
    );

    const seenBefore = new Set<string>();
    for (const e of pastEventsRes.data ?? []) {
      if (e.anon_id) seenBefore.add(e.anon_id);
      if (e.user_id) seenBefore.add(e.user_id);
    }

    const visitors = new Set<string>();
    const newVisitors = new Set<string>();
    const knownClients = new Set<string>();
    const deviceCount = new Map<string, number>();
    const deviceSeen = new Set<string>(); // vid|device — считаем устройства по визитёрам
    const funnelReach = new Map<string, Set<string>>();
    type VisitorStory = {
      vid: string;
      userId: string | null;
      device: string;
      referrer: string | null;
      first: string;
      last: string;
      steps: string[]; // человекочитаемые действия в порядке появления
      raw: Set<string>;
      events: number;
    };
    const stories = new Map<string, VisitorStory>();
    const hhmm = (iso: string) =>
      new Intl.DateTimeFormat("ru-RU", { timeZone: TZ, hour: "2-digit", minute: "2-digit" })
        .format(new Date(iso));

    // Перевод технических меток в понятные слова
    const ACTION_RULES: Array<[RegExp, string]> = [
      [/^booking_open$/i, "открыл окно записи на тренировку"],
      [/^booking_date$/i, "выбрал дату тренировки"],
      [/^booking_time$/i, "выбрал время тренировки"],
      [/^booking_payment$/i, "дошёл до выбора оплаты"],
      [/^booking_done$/i, "завершил запись на тренировку"],
      [/^signup/i, "зарегистрировался в приложении"],
      [/^(фото|photo|take a picture|сделать фото)$/i, "загрузил фото еды"],
      [/(голос|сказать|voice|записать)/i, "добавлял еду голосом"],
      [/(вручную|manual|добавить блюдо|написать)/i, "добавлял еду вручную текстом"],
      [/^(подтвердить|confirm|сохранить|save|ок|ok)$/i, "подтвердил запись о еде"],
      [/(рекоменд|recommend|совет)/i, "читал рекомендации по питанию"],
      [/(пересчитать|кбжу|калори)/i, "правил калории и состав блюда"],
      [/^(удалить|delete|убрать)$/i, "удалял позицию из дневника"],
      [/^(☀️|🍽|🌙|🍎)$/u, "отмечал тип приёма пищи"],
      [/(вода|жидкост|water)/i, "отмечал выпитую воду"],
      [/(талия|грудь|бёдра|бедра|рука|нога|вес|замер)/i, "вносил замеры тела"],
      [/(цен|pricing|buy now|занятий|sessions|пакет|package)/i, "смотрел цены и пакеты занятий"],
      [/(календар|расписан|schedule|мои тренировки)/i, "смотрел своё расписание"],
      [/^(пн|вт|ср|чт|пт|сб|вс|сегодня|этот день|завтра)$/i, "листал дни в расписании"],
      [/^(about|о тренере|обо мне|отзыв|reviews)$/i, "читал раздел о тренере и отзывы"],
      [/(отправить|не отправлять|отчёт|отчет|report)/i, "решал, отправлять ли отчёт тренеру"],
      [/^(get started|sign in|войти|next|skip|далее|следующий|próximo)$/i,
        "проходил первое знакомство с приложением"],
      [/(тест|assessment|анкет)/i, "проходил анкету о питании и здоровье"],
      [/(отмен|cancel)/i, "отменял действие"],
      [/(достижен|achievement|медал)/i, "смотрел свои достижения"],
      [/(whatsapp|telegram|написать)/i, "писал тренеру в мессенджер"],
    ];

    const describeAction = (label: string): string | null => {
      const l = (label || "").trim();
      if (!l) return null;
      for (const [re, text] of ACTION_RULES) if (re.test(l)) return text;
      if (/^\d{1,2}([:.]\d{2})?$/.test(l)) return "выбирал время или дату";
      return null;
    };

    for (const e of events) {
      const vid = e.user_id || e.anon_id;
      if (!vid) continue;
      visitors.add(vid);
      if (e.user_id) knownClients.add(e.user_id);
      if (!seenBefore.has(vid) && !(e.user_id && seenBefore.has(e.user_id))) newVisitors.add(vid);

      const dev = e.device || "?";
      const key = `${vid}|${dev}`;
      if (!deviceSeen.has(key)) {
        deviceSeen.add(key);
        deviceCount.set(dev, (deviceCount.get(dev) || 0) + 1);
      }
      let st = stories.get(vid);
      if (!st) {
        st = {
          vid, userId: e.user_id ?? null, device: dev, referrer: e.referrer ?? null,
          first: hhmm(e.created_at), last: hhmm(e.created_at),
          steps: [], raw: new Set<string>(), events: 0,
        };
        stories.set(vid, st);
      }
      if (e.user_id) st.userId = e.user_id;
      if (e.referrer && !st.referrer) st.referrer = e.referrer;
      st.last = hhmm(e.created_at);
      st.events++;
      if (e.event_type !== "screen") {
        st.raw.add(String(e.label || "").toLowerCase());
        const phrase = describeAction(e.label);
        if (phrase && !st.steps.includes(phrase)) st.steps.push(phrase);
      }
      if (e.event_type === "funnel") {
        if (!funnelReach.has(e.label)) funnelReach.set(e.label, new Set());
        funnelReach.get(e.label)!.add(vid);
      }
    }
    // Клиенты, которые уже были раньше, не считаются «новыми»
    for (const uid of knownClients) if (seenBefore.has(uid)) newVisitors.delete(uid);

    const DEVICE_LABEL: Record<string, string> = {
      iphone: "📱 iPhone", ipad: "📱 iPad", android: "📱 Android",
      "android-tablet": "📱 Android планшет", tablet: "📱 Планшет", mobile: "📱 Телефон",
      mac: "💻 Mac", windows: "💻 Windows", linux: "💻 Linux", desktop: "💻 Компьютер",
    };
    const deviceLines = Array.from(deviceCount.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([d, c]) => `• ${DEVICE_LABEL[d] || esc(d)} — ${c}`);

    const reach = (k: string) => funnelReach.get(k)?.size || 0;
    const bookingOpen = reach("booking_open");
    const bookingDone = reach("booking_done");
    const signupDone = reach("signup_done");
    const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

    // Имена вернувшихся клиентов
    const clientIds = Array.from(knownClients);
    const visitorNames: string[] = [];
    if (clientIds.length) {
      const { data: vp } = await supabase
        .from("profiles").select("user_id, full_name").in("user_id", clientIds);
      for (const p of vp ?? []) {
        nameById.set(p.user_id, p.full_name || "Без имени");
        visitorNames.push(esc(p.full_name || "Без имени"));
      }
    }

    // ---------- Рассказ о каждом визите обычными словами ----------
    const DEVICE_WORD: Record<string, string> = {
      iphone: "с iPhone", ipad: "с iPad", android: "с Android-телефона",
      "android-tablet": "с Android-планшета", tablet: "с планшета", mobile: "с телефона",
      mac: "с Mac", windows: "с компьютера на Windows", linux: "с компьютера",
      desktop: "с компьютера",
    };

    const goalOf = (st: VisitorStory): string => {
      const has = (re: RegExp) => Array.from(st.raw).some((l) => re.test(l));
      const stepsText = st.steps.join(" ");
      if (/завершил запись/.test(stepsText)) return "записался на тренировку — цель достигнута";
      if (/оплат/.test(stepsText)) return "дошёл до оплаты, но бронь не подтвердил";
      if (/выбрал время|выбрал дату/.test(stepsText)) return "подбирал удобное время, но записаться не закончил";
      if (/открыл окно записи/.test(stepsText)) return "хотел записаться, но закрыл окно сразу";
      if (/подтвердил запись о еде|загрузил фото еды|голосом|вручную/.test(stepsText))
        return "вёл дневник питания";
      if (/рекомендации по питанию/.test(stepsText)) return "разбирался в рекомендациях по питанию";
      if (/замеры тела/.test(stepsText)) return "заносил свои замеры";
      if (/цены и пакеты/.test(stepsText)) return "изучал стоимость занятий";
      if (/расписани/.test(stepsText)) return "проверял, когда у него тренировка";
      if (/анкету/.test(stepsText)) return "заполнял анкету";
      if (has(/./) === false && st.events <= 2) return "просто открыл приложение и вышел";
      return "походил по приложению без конкретного действия";
    };

    const storyLine = (st: VisitorStory, title: string): string => {
      const dev = DEVICE_WORD[st.device] || "с неизвестного устройства";
      const when = st.first === st.last ? `в ${st.first}` : `с ${st.first} до ${st.last}`;
      const what = st.steps.length
        ? st.steps.slice(0, 6).join(", ")
        : "только смотрел экраны, ничего не нажимал";
      return `• <b>${title}</b> зашёл ${when} ${dev}: ${what}. Похоже, ${goalOf(st)}.`;
    };

    const allStories = Array.from(stories.values());
    const clientStories = allStories
      .filter((s) => s.userId)
      .sort((a, b) => a.first.localeCompare(b.first));
    const newGuestStories = allStories
      .filter((s) => !s.userId && newVisitors.has(s.vid))
      .sort((a, b) => a.first.localeCompare(b.first));
    const returningGuestStories = allStories
      .filter((s) => !s.userId && !newVisitors.has(s.vid))
      .sort((a, b) => a.first.localeCompare(b.first));

    const clientLines = clientStories.map((s) => storyLine(s, nameById.get(s.userId!) || "Клиент"));
    const newGuestLines = newGuestStories.map((s, i) =>
      storyLine(s, `Новый гость №${i + 1}${s.referrer ? ` (из «${esc(s.referrer)}»)` : ""}`));
    const returningGuestLines = returningGuestStories.map((s, i) =>
      storyLine(s, `Гость без входа №${i + 1}${s.referrer ? ` (из «${esc(s.referrer)}»)` : ""}`));

    const guestsCount = Math.max(0, visitors.size - knownClients.size);

    const dayLabel = new Date(`${day}T12:00:00`).toLocaleDateString("ru-RU", {
      day: "2-digit", month: "long", weekday: "short",
    });

    const L: string[] = [];
    L.push(`📊 <b>Итоги дня — ${esc(dayLabel)}</b>`);
    L.push("");
    L.push(
      `🆕 Регистраций: <b>${newProfiles.length}</b>  •  ` +
      `📱 Активных в приложении: <b>${activeUsers.size}</b>`,
    );

    L.push("", "<b>👥 Посещаемость</b>");
    L.push(
      `Всего визитёров: <b>${visitors.size}</b>  •  ` +
      `🆕 Новых: <b>${newVisitors.size}</b>  •  ` +
      `🔁 Вернувшихся клиентов: <b>${knownClients.size}</b>  •  ` +
      `👤 Гостей без входа: <b>${guestsCount}</b>`,
    );
    if (visitorNames.length) {
      L.push(`Кто заходил: ${visitorNames.join(", ")}`);
    }

    L.push("", "<b>🙋 Существующие клиенты — что делали</b>");
    if (clientLines.length) L.push(...clientLines);
    else L.push("• Сегодня никто из ваших клиентов в приложение не заходил.");

    L.push("", "<b>🆕 Новые люди — что делали</b>");
    if (newGuestLines.length) L.push(...newGuestLines);
    else L.push("• Новых посетителей сегодня не было.");

    if (returningGuestLines.length) {
      L.push("", "<b>👤 Заходили раньше, но не регистрировались</b>", ...returningGuestLines);
    }

    L.push("", "<b>📈 Конверсия</b>");
    L.push(
      `• Открыли запись: <b>${bookingOpen}</b> (${pct(bookingOpen, visitors.size)}% от визитов)\n` +
      `• Завершили бронь: <b>${bookingDone}</b> (${pct(bookingDone, bookingOpen)}% от открывших)\n` +
      `• Заявок гостей: <b>${guests.length}</b>  •  Регистраций: <b>${signupDone || newProfiles.length}</b>`,
    );

    // Источники переходов: по одному на визитёра
    const SOURCE_LABEL = (r: string | null): string => {
      const v = (r || "Прямой заход").trim();
      const k = v.toLowerCase();
      if (k.startsWith("google ads")) return "📢 " + v;
      if (k === "gbp" || k === "google maps") return "📍 Google Maps (ваша карточка)";
      if (k.includes("youtube")) return "▶️ YouTube (реклама Google на YouTube)";
      if (k === "google") return "🔎 Google поиск";
      if (k === "ig" || k.includes("instagram")) return "📸 Instagram";
      if (k.includes("facebook") || k === "fb") return "📘 Facebook";
      if (k.includes("telegram")) return "✈️ Telegram";
      if (k.includes("whatsapp")) return "💬 WhatsApp";
      if (k.includes("tiktok")) return "🎵 TikTok";
      if (k.includes("bing")) return "🔎 Bing";
      if (k.includes("chatgpt")) return "🤖 ChatGPT";
      if (k === "прямой заход") return "🔗 Прямой заход (ссылка, закладка, QR)";
      return "🌐 " + v;
    };
    const srcCount = new Map<string, number>();
    for (const s of stories.values()) {
      if ((s.referrer || "").includes("lovable")) continue;
      const lbl = SOURCE_LABEL(s.referrer);
      srcCount.set(lbl, (srcCount.get(lbl) || 0) + 1);
    }
    if (srcCount.size) {
      L.push("", "<b>🧭 Откуда пришли</b>", ...[...srcCount].sort((a, b) => b[1] - a[1]).map(([l, c]) => `• ${esc(l)} — ${c}`));
    }

    if (deviceLines.length) {
      L.push("", "<b>💻 Устройства</b>", ...deviceLines);
    }


    if (newProfiles.length) {
      L.push("", "<b>Новые клиенты</b>", ...newProfiles.map((p: any) =>
        `• ${esc(p.full_name || "Без имени")} (${p.preferred_language === "en" ? "EN" : "RU"})`));
    }

    if (guests.length) {
      L.push("", "<b>Заявки гостей</b>", ...guests.map((g: any) =>
        `• ${esc(g.guest_name)} → ${g.session_date}${g.session_time ? " " + String(g.session_time).slice(0, 5) : ""} (${esc(g.status)})`));
    }

    if (nutritionLines.length) {
      L.push("", "<b>Дневник питания</b>", ...nutritionLines);
    }

    if (measurements.length) {
      const uniq = Array.from(new Set(measurements.map((m: any) => m.user_id)));
      L.push("", "<b>Замеры</b>", ...uniq.map((u) => `• ${nm(u as string)}`));
    }

    if (tests.length) {
      L.push("", "<b>Тесты</b>", ...tests.map((t: any) =>
        `• ${nm(t.user_id)} — ${t.overall_percentage}% (${esc(t.test_type)})`));
    }

    if (achievements.length) {
      L.push("", "<b>Достижения</b>", ...achievements.map((a: any) =>
        `• ${nm(a.user_id)} — ${esc(a.title_ru)}`));
    }

    if (debts.length) L.push("", "🔴 <b>Долги</b>", ...debts);

    // ---------- Вывод ----------
    const verdict: string[] = [];
    if (visitors.size === 0) {
      verdict.push("Трафика не было — брони и покупки ожидать неоткуда.");
    } else if (bookingDone > 0 || guests.length > 0) {
      verdict.push(
        `Брони есть (${bookingDone + guests.length}). Основной источник — ${
          deviceLines[0] ? deviceLines[0].replace("• ", "").split(" — ")[0] : "мобильные"
        }.`,
      );
    } else if (bookingOpen > 0) {
      verdict.push(
        `Люди ${bookingOpen} раз нажимали кнопку записи, но до конца бронирование не дошёл никто — подробности по каждому человеку — выше. `,
      );
    } else if (newVisitors.size > 0) {
      verdict.push(
        `${newVisitors.size} новых посетителей сегодня кнопку записи не открывали.`,
      );
    } else {
      verdict.push("Заходили только знакомые пользователи, попыток брони не было.");
    }
    if (debts.length) verdict.push(`Есть долги по занятиям: ${debts.length} — стоит напомнить об оплате.`);

    L.push("", "🧠 <b>Вывод</b>", ...verdict.map((v) => `• ${v}`));

    const text = L.join("\n");

    if (dryRun) {
      return new Response(JSON.stringify({ ok: true, dry_run: true, text }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const TG_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN");
    const TG_CHAT = Deno.env.get("TELEGRAM_CHAT_ID");
    if (!TG_TOKEN || !TG_CHAT) throw new Error("Telegram credentials are not configured");

    // Отчёт может быть длинным — режем по строкам, чтобы «Вывод» не терялся
    const chunks: string[] = [];
    let buf = "";
    for (const line of text.split("\n")) {
      if ((buf + "\n" + line).length > 3800) {
        chunks.push(buf);
        buf = line;
      } else {
        buf = buf ? `${buf}\n${line}` : line;
      }
    }
    if (buf) chunks.push(buf);

    for (const chunk of chunks) {
      const res = await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: TG_CHAT,
          text: chunk,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      });
      const tg = await res.json();
      if (!res.ok || tg?.ok === false) {
        console.error("Telegram error:", res.status, JSON.stringify(tg));
        return new Response(JSON.stringify({ error: "Telegram send failed", details: tg }), {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    return new Response(JSON.stringify({ ok: true, date: day }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("daily-digest failed:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
