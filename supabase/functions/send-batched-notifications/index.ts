import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { notifyClient } from "../_shared/clientNotify.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const BATCH_DELAY_SECONDS = 180;

const escapeHtml = (s: string): string =>
  s ? s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') : s;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const cronSecret = Deno.env.get('CRON_SECRET');
  if (!cronSecret || req.headers.get('x-cron-secret') !== cronSecret) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const telegramToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
    const trainerChatId = Deno.env.get("TELEGRAM_CHAT_ID");

    const { data: pending, error } = await supabase
      .from("pending_notifications")
      .select("*")
      .eq("is_sent", false)
      .order("created_at", { ascending: true });

    if (error) throw error;
    if (!pending || pending.length === 0) {
      return new Response(JSON.stringify({ message: "No pending notifications" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const grouped: Record<string, typeof pending> = {};
    for (const notification of pending) {
      if (!grouped[notification.client_user_id]) grouped[notification.client_user_id] = [];
      grouped[notification.client_user_id].push(notification);
    }

    const now = new Date();
    const sentIds: string[] = [];
    let sentCount = 0;
    let awaitingEmailCount = 0;

    for (const [clientId, notifications] of Object.entries(grouped)) {
      const lastCreated = new Date(notifications[notifications.length - 1].created_at);
      const secondsSinceLast = (now.getTime() - lastCreated.getTime()) / 1000;
      if (secondsSinceLast < BATCH_DELAY_SECONDS) continue;

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, preferred_language")
        .eq("user_id", clientId)
        .single();

      const clientLang = profile?.preferred_language === "en" ? "en" : "ru";
      const clientLines = notifications.map((notification: any) => {
        if (clientLang === "en") return notification.details_en || notification.details_ru || notification.details;
        return notification.details_ru || notification.details_en || notification.details;
      });
      const clientHeader = clientLang === "en" ? "📋 <b>Schedule update</b>" : "📋 <b>Обновление расписания</b>";
      const consolidatedMessage = `${clientHeader}\n\n${clientLines.join("\n\n")}`;

      const via = await notifyClient(supabase, clientId, {
        message: consolidatedMessage,
        lang: clientLang,
        idempotencyKey: `schedule-update-${notifications.map((notification: any) => notification.id).join("-").slice(0, 180)}`,
      });

      // Keep unsent rows pending: adding a confirmed email later must not lose
      // schedule changes, and no client Telegram fallback is allowed.
      if (via !== "email") {
        awaitingEmailCount++;
        console.warn(`[schedule-email] client ${clientId} has no deliverable confirmed email; keeping ${notifications.length} notifications pending`);
        continue;
      }

      sentIds.push(...notifications.map((notification) => notification.id));
      sentCount++;

      if (telegramToken && trainerChatId) {
        const trainerLines = notifications.map((notification: any) => notification.details_ru || notification.details_en || notification.details);
        const clientName = escapeHtml(profile?.full_name || "Клиент");
        const trainerSummary = `📋 <b>Изменения отправлены клиенту ${clientName} на почту</b> (lang: ${clientLang})\n\n${trainerLines.join("\n\n")}`;
        await sendTelegramMessage(telegramToken, trainerChatId, trainerSummary);
      }
    }

    if (sentIds.length > 0) {
      const { error: markError } = await supabase
        .from("pending_notifications")
        .update({ is_sent: true })
        .in("id", sentIds);
      if (markError) throw markError;
    }

    return new Response(
      JSON.stringify({
        success: true,
        clients_notified: sentCount,
        clients_awaiting_email: awaitingEmailCount,
        messages_processed: sentIds.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in batched notifications:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function sendTelegramMessage(token: string, chatId: string, text: string) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
  });
  const data = await res.json();
  if (!res.ok) console.error(`Telegram API error [${res.status}]:`, data);
  return data;
}
