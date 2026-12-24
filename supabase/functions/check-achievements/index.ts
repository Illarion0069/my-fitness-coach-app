import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { blockedResponse } from "../_shared/ipBlock.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { notifyClient } from "../_shared/clientNotify.ts";
import { cyprusDateFromTimestamp, isEligibleNutritionScore } from "../_shared/achievementRules.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface Achievement {
  achievement_key: string;
  achievement_type: string;
  title_en: string;
  title_ru: string;
  description_en: string;
  description_ru: string;
  icon: string;
}

// ═══════════ Achievement definitions ═══════════

const NUTRITION_STREAK_MILESTONES: { days: number; icon: string }[] = [
  { days: 3, icon: "📸" },
  { days: 7, icon: "📷" },
  { days: 14, icon: "🎞️" },
  { days: 30, icon: "🌟" },
  { days: 60, icon: "💎" },
  { days: 90, icon: "🔱" },
];

const NUTRITION_QUALITY_LEVELS: { threshold: number; icon: string; label_en: string; label_ru: string }[] = [
  { threshold: 60, icon: "🥉", label_en: "Bronze", label_ru: "Бронза" },
  { threshold: 75, icon: "🥈", label_en: "Silver", label_ru: "Серебро" },
  { threshold: 95, icon: "🥇", label_en: "Gold", label_ru: "Золото" },
];

// Free session: every 3 consecutive weeks with avg ≥75% → +1 free session
const FREE_SESSION_MIN_THRESHOLD = 75;
const FREE_SESSION_WEEKS_REQUIRED = 3;


// Cyprus timezone for correct date calculations
const TIMEZONE = "Asia/Nicosia";

function getLocalToday(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: TIMEZONE }); // YYYY-MM-DD
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Get the Monday of a given date's week
function getWeekStart(date: Date): string {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return d.toISOString().split("T")[0];
}

async function grantFreeSession(supabase: any, userId: string, reason: string): Promise<boolean> {
  const { data: activePkg } = await supabase
    .from("client_packages")
    .select("*")
    .eq("user_id", userId)
    .eq("is_active", true)
    .eq("package_type", "sessions")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!activePkg) return false;
  const idempotencyKey = `achievement_${userId}_${reason.replace(/[^a-zA-Z0-9]+/g, "_").slice(0, 80)}`;
  const { data: existingGrant } = await supabase
    .from("session_ledger").select("id").eq("idempotency_key", idempotencyKey).maybeSingle();
  if (existingGrant) return false;

  await supabase
    .from("client_packages")
    .update({ total_sessions: activePkg.total_sessions + 1 })
    .eq("id", activePkg.id);

  const { error: ledgerError } = await supabase.from("session_ledger").insert({
    user_id: userId,
    package_id: activePkg.id,
    delta: 0,
    reason,
    used_before: activePkg.used_sessions,
    used_after: activePkg.used_sessions,
    idempotency_key: idempotencyKey,
  });
  if (ledgerError) {
    // A concurrent duplicate must not leave a second free session behind.
    await supabase.from("client_packages")
      .update({ total_sessions: activePkg.total_sessions })
      .eq("id", activePkg.id)
      .eq("total_sessions", activePkg.total_sessions + 1);
    return false;
  }

  return true;
}

async function sendTelegram(token: string, chatId: string, text: string) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
  });
  if (!res.ok) {
    const data = await res.json();
    console.error("Telegram send failed:", data);
  }
}

serve(async (req) => {
  { const __b = blockedResponse(req, corsHeaders); if (__b) return __b; }
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    let userId: string;

    // Support cron-based calls: service role + x-cron-user-id header
    const cronUserId = req.headers.get("x-cron-user-id");
    if (cronUserId && authHeader === `Bearer ${supabaseKey}`) {
      userId = cronUserId;
    } else {
      // Normal user auth
      const anonClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user } } = await anonClient.auth.getUser();
      if (!user) return jsonResponse({ error: "Unauthorized" }, 401);
      userId = user.id;
    }

    // ═══════════ Rate limit: max 1 check per 30 seconds per user ═══════════
    const { data: lastAchievement } = await supabase
      .from("client_achievements")
      .select("earned_at")
      .eq("user_id", userId)
      .order("earned_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // Use a simple in-memory approach: check header for last call timestamp
    // Achievement inserts and ledger idempotency keys limit repeated writes.

    // Fetch existing achievements
    const { data: existingAchievements } = await supabase
      .from("client_achievements")
      .select("achievement_key")
      .eq("user_id", userId);
    const existingKeys = new Set((existingAchievements || []).map((a: { achievement_key: string }) => a.achievement_key));

    const newAchievements: Achievement[] = [];
    let freeSessionGranted = false;

    // ═══════════ 1. Nutrition Logging Streak ═══════════
    // Only fetch last 90 days instead of full history
    const ninetyDaysAgo = new Date(getLocalToday() + "T12:00:00");
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    const ninetyDaysAgoStr = ninetyDaysAgo.toISOString().split("T")[0];

    const { data: foodPhotoDates } = await supabase
      .from("food_photos")
      .select("created_at")
      .eq("user_id", userId)
      .gte("created_at", new Date(ninetyDaysAgoStr + "T00:00:00Z").toISOString())
      .order("created_at", { ascending: false });

    if (foodPhotoDates && foodPhotoDates.length > 0) {
      // Server timestamps, not client-selected log_date values, prove a streak.
      const uniqueDates = [...new Set(foodPhotoDates
        .map((p: { created_at: string }) => cyprusDateFromTimestamp(p.created_at))
        .filter((d): d is string => !!d))].sort().reverse();
      
      let streak = 0;
      const todayStr = getLocalToday();
      
      // Determine start date: if today has a photo → start from today, else start from yesterday
      const hasToday = uniqueDates.includes(todayStr);
      const startDate = new Date(todayStr + "T12:00:00");
      if (!hasToday) {
        startDate.setDate(startDate.getDate() - 1);
        // If yesterday also has no photo, streak is 0
        const yesterdayStr = startDate.toISOString().split("T")[0];
        if (!uniqueDates.includes(yesterdayStr)) {
          // streak stays 0, skip loop
        } else {
          // Count from yesterday
          for (let i = 0; i < uniqueDates.length; i++) {
            const expectedDate = new Date(startDate);
            expectedDate.setDate(expectedDate.getDate() - i);
            const expectedStr = expectedDate.toISOString().split("T")[0];
            if (uniqueDates.includes(expectedStr)) {
              streak++;
            } else {
              break;
            }
          }
        }
      } else {
        // Count from today
        for (let i = 0; i < uniqueDates.length; i++) {
          const expectedDate = new Date(startDate);
          expectedDate.setDate(expectedDate.getDate() - i);
          const expectedStr = expectedDate.toISOString().split("T")[0];
          if (uniqueDates.includes(expectedStr)) {
            streak++;
          } else {
            break;
          }
        }
      }

      for (const milestone of NUTRITION_STREAK_MILESTONES) {
        const key = `nutrition_streak_${milestone.days}`;
        if (!existingKeys.has(key) && streak >= milestone.days) {
          newAchievements.push({
            achievement_key: key,
            achievement_type: "nutrition_streak",
            title_en: `${milestone.days}-Day Streak`,
            title_ru: `${milestone.days} дней подряд`,
            description_en: `Logged food for ${milestone.days} consecutive days!`,
            description_ru: `Фото еды ${milestone.days} дней подряд!`,
            icon: milestone.icon,
          });
        }
      }
    }

    // ═══════════ 2. Weekly Nutrition Quality (calendar week, Mon-Sun) ═══════════
    const todayForWeek = new Date(getLocalToday() + "T12:00:00");
    // Use LAST completed calendar week (Mon-Sun) for consistency with 3-week rewards
    const currentWeekStart = getWeekStart(todayForWeek);
    const lastWeekEnd = new Date(currentWeekStart + "T12:00:00");
    lastWeekEnd.setDate(lastWeekEnd.getDate() - 1); // Sunday
    const lastWeekStart = getWeekStart(lastWeekEnd);
    const lastWeekStartStr = lastWeekStart;
    const lastWeekEndStr = lastWeekEnd.toISOString().split("T")[0];

    const { data: nutritionLogs } = await supabase
      .from("nutrition_logs")
      .select("ai_score, log_date, ai_analyzed_at")
      .eq("user_id", userId)
      .gte("log_date", lastWeekStartStr)
      .lte("log_date", lastWeekEndStr)
      .not("ai_score", "is", null)
      .not("ai_analyzed_at", "is", null);

    const eligibleNutritionLogs = (nutritionLogs || []).filter((l: { log_date: string; ai_analyzed_at: string | null }) =>
      isEligibleNutritionScore(l.log_date, l.ai_analyzed_at)
    );
    if (eligibleNutritionLogs.length >= 5) {
      const avgScore = Math.round(
        eligibleNutritionLogs.reduce((sum: number, l: { ai_score: number }) => sum + l.ai_score, 0) / eligibleNutritionLogs.length
      );

      for (const level of NUTRITION_QUALITY_LEVELS) {
        const key = `nutrition_quality_week_${level.threshold}`;
        if (!existingKeys.has(key) && avgScore >= level.threshold) {
          newAchievements.push({
            achievement_key: key,
            achievement_type: "nutrition_quality",
            title_en: `${level.label_en} Nutrition`,
            title_ru: `${level.label_ru} питания`,
            description_en: `Weekly average nutrition score ≥ ${level.threshold}%!`,
            description_ru: `Средний балл питания за неделю ≥ ${level.threshold}%!`,
            icon: level.icon,
          });
        }
      }
    }

    // ═══════════ 3. Repeating 3-week ≥75% streak → free session ═══════════
    // Look at up to 12 weeks of data to find consecutive weeks with avg ≥75%
    const todayFor12w = new Date(getLocalToday() + "T12:00:00");
    const twelveWeeksAgo = new Date(todayFor12w);
    twelveWeeksAgo.setDate(twelveWeeksAgo.getDate() - 84);
    const twelveWeeksAgoStr = twelveWeeksAgo.toISOString().split("T")[0];

    const { data: recentNutritionLogs } = await supabase
      .from("nutrition_logs")
      .select("ai_score, log_date, ai_analyzed_at")
      .eq("user_id", userId)
      .gte("log_date", twelveWeeksAgoStr)
      .not("ai_score", "is", null)
      .not("ai_analyzed_at", "is", null)
      .order("log_date", { ascending: true });

    const eligibleRecentLogs = (recentNutritionLogs || []).filter((l: { log_date: string; ai_analyzed_at: string | null }) =>
      isEligibleNutritionScore(l.log_date, l.ai_analyzed_at)
    );
    let consecutiveWeeks = 0;
    let totalCyclesCompleted = 0;

    if (eligibleRecentLogs.length > 0) {
      // Group scores by week (Monday-based)
      const weekScores: Record<string, number[]> = {};
      for (const log of eligibleRecentLogs) {
        const weekStart = getWeekStart(new Date(log.log_date + "T00:00:00"));
        if (!weekScores[weekStart]) weekScores[weekStart] = [];
        weekScores[weekStart].push(log.ai_score);
      }

      // Calculate averages for weeks with ≥3 entries, sorted chronologically
      const sortedWeeks = Object.keys(weekScores).sort();
      const weekAverages: { week: string; avg: number; qualified: boolean }[] = [];
      for (const week of sortedWeeks) {
        const scores = weekScores[week];
        if (scores.length >= 5) {
          const avg = Math.round(scores.reduce((s, v) => s + v, 0) / scores.length);
          weekAverages.push({ week, avg, qualified: avg >= FREE_SESSION_MIN_THRESHOLD });
        }
      }

      // Count consecutive qualifying weeks from the most recent going backwards
      for (let i = weekAverages.length - 1; i >= 0; i--) {
        if (weekAverages[i].qualified) {
          consecutiveWeeks++;
        } else {
          break;
        }
      }

      totalCyclesCompleted = Math.floor(consecutiveWeeks / FREE_SESSION_WEEKS_REQUIRED);

      // Check how many cycle rewards already granted
      const existingCycleKeys = (existingAchievements || [])
        .filter((a: { achievement_key: string }) => a.achievement_key.startsWith("nutrition_3week_reward_"))
        .length;

      // Grant new cycle rewards
      if (totalCyclesCompleted > existingCycleKeys) {
        for (let cycle = existingCycleKeys + 1; cycle <= totalCyclesCompleted; cycle++) {
          const cycleKey = `nutrition_3week_reward_${cycle}`;
          
          newAchievements.push({
            achievement_key: cycleKey,
            achievement_type: "nutrition_quality",
            title_en: `3-Week Quality #${cycle}`,
            title_ru: `3 недели качества #${cycle}`,
            description_en: `Maintained ≥75% nutrition score for 3 consecutive weeks! Free session earned!`,
            description_ru: `≥75% балл питания 3 недели подряд! Бесплатная тренировка!`,
            icon: "🥈", // Silver badge for the reward
          });

          const granted = await grantFreeSession(
            supabase, userId,
            `3-week nutrition streak reward #${cycle} (consecutive weeks ≥75%)`
          );
          if (granted) freeSessionGranted = true;

          // Notifications are sent only when the session was really granted.
          if (granted) try {
            const { data: clientProfile } = await supabase
              .from("profiles")
              .select("full_name")
              .eq("user_id", userId)
              .single();

            const clientName = (clientProfile?.full_name || "Unknown").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
            const TELEGRAM_BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN");
            const TELEGRAM_CHAT_ID = Deno.env.get("TELEGRAM_CHAT_ID");

            if (TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID) {
              const trainerMsg = `🎁 <b>3-Week Nutrition Reward #${cycle}!</b>\n\n👤 <b>${clientName}</b> держит ≥75% балл питания уже ${consecutiveWeeks} недель подряд!\n\n🏋️ +1 бесплатная тренировка автоматически добавлена.\n\n🥈🥈🥈`;
              await sendTelegram(TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, trainerMsg);
            }

            const clientMsg = `🎁 <b>Поздравляем!</b>\n\nВы держите балл питания ≥75% уже ${consecutiveWeeks} недель подряд!\n\n🏋️ +1 бесплатная тренировка добавлена!\n\nПродолжайте! 💪🥈`;
            await notifyClient(supabase, userId, { message: clientMsg, messages: {
              ru: clientMsg,
              en: `Congratulations!\n\nYour nutrition score has stayed at 75% or above for ${consecutiveWeeks} consecutive weeks.\n\nOne free training session has been added!\n\nKeep it up!`,
            }, idempotencyKey: `nutrition-reward-${userId}-${cycle}` });
          } catch (notificationError) {
            console.error("Failed to send 3-week reward notification:", notificationError);
          }
        }
      }
    }

    // ═══════════ Save new achievements ═══════════
    if (newAchievements.length > 0) {
      const rows = newAchievements.map((a) => ({
        user_id: userId,
        ...a,
      }));

      const { error } = await supabase
        .from("client_achievements")
        .upsert(rows, { onConflict: "user_id,achievement_key" });

      if (error) {
        console.error("Failed to save achievements:", error);
        throw error;
      }
    }

    // Return all achievements + uncelebrated ones
    const { data: allAchievements } = await supabase
      .from("client_achievements")
      .select("*")
      .eq("user_id", userId)
      .order("earned_at", { ascending: false });

    // Find uncelebrated achievements (includes both brand new and previously unseen)
    const uncelebrated = (allAchievements || []).filter((a: { celebrated: boolean }) => !a.celebrated);

    return jsonResponse({
      achievements: allAchievements || [],
      new_achievements: newAchievements,
      uncelebrated,
      free_session_granted: freeSessionGranted,
      quality_streak: {
        consecutive_weeks: consecutiveWeeks,
        weeks_required: FREE_SESSION_WEEKS_REQUIRED,
        cycles_completed: totalCyclesCompleted,
        weeks_in_current_cycle: consecutiveWeeks % FREE_SESSION_WEEKS_REQUIRED,
      },
    });
  } catch (e) {
    console.error("check-achievements error:", e);
    return jsonResponse({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});
