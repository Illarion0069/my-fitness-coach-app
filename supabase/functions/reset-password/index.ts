import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { blockedResponse } from "../_shared/ipBlock.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { reportSecurityEvent, looksMalicious } from "../_shared/securityAlert.ts";
import { isAssignedClient } from "../_shared/clientAccess.ts";
import { verifyTurnstile } from "../_shared/turnstile.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Rate limit configuration
const MAX_ATTEMPTS_PER_IDENTIFIER = 3; // per window
const MAX_ATTEMPTS_PER_IP = 10;        // per window
const WINDOW_MINUTES = 15;
const SITE_URL = "https://limassol-fitness.com";

serve(async (req) => {
  { const __b = blockedResponse(req, corsHeaders); if (__b) return __b; }
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminClient = createClient(supabaseUrl, serviceKey);

    const body = await req.json();
    const { action } = body;

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("cf-connecting-ip") ||
      "unknown";

    // Helper: log an attempt (best-effort, never throws)
    const logAttempt = async (identifier: string, success: boolean, errorCode?: string) => {
      try {
        await adminClient.from("password_reset_attempts").insert({
          identifier: identifier.slice(0, 100),
          ip,
          success,
          error_code: errorCode ?? null,
        });
      } catch (e) {
        console.warn("logAttempt failed:", e);
      }
    };

    // Helper: check rate limits
    const isRateLimited = async (identifier: string): Promise<{ limited: boolean; reason?: string }> => {
      const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
      const { count: idCount } = await adminClient
        .from("password_reset_attempts")
        .select("id", { count: "exact", head: true })
        .eq("identifier", identifier)
        .gte("created_at", since);
      if ((idCount ?? 0) >= MAX_ATTEMPTS_PER_IDENTIFIER) {
        return { limited: true, reason: "identifier" };
      }
      const { count: ipCount } = await adminClient
        .from("password_reset_attempts")
        .select("id", { count: "exact", head: true })
        .eq("ip", ip)
        .gte("created_at", since);
      if ((ipCount ?? 0) >= MAX_ATTEMPTS_PER_IP) {
        return { limited: true, reason: "ip" };
      }
      return { limited: false };
    };

    // ACTION: send_new_password — lookup by phone OR email, send recovery by email.
    if (action === "send_new_password") {
      if (!(await verifyTurnstile(req, body.captchaToken))) {
        return json({ error: "captcha_failed", message: "Подтвердите, что вы не робот, и попробуйте ещё раз." }, 403);
      }
      const mode = body.mode === "email" ? "email" : "phone";
      const identifier = String(body.identifier || "").trim();
      if (!identifier || identifier.length < 5 || identifier.length > 100 || looksMalicious(identifier)) {
        if (identifier && looksMalicious(identifier)) {
          await reportSecurityEvent(req, {
            kind: "injection_attempt",
            severity: "attack",
            detail: "В поле восстановления пароля прислали вредоносный текст (попытка внедрения кода).",
          });
        }
        return json({ error: "invalid_identifier" }, 400);
      }

      // Rate limit BEFORE doing anything else
      const rl = await isRateLimited(identifier);
      if (rl.limited) {
        await logAttempt(identifier, false, `rate_limit_${rl.reason}`);
        await reportSecurityEvent(req, {
          kind: "brute_force_reset",
          severity: "attack",
          detail: `Слишком много запросов на восстановление пароля (лимит по ${rl.reason === "ip" ? "IP-адресу" : "номеру/почте"}). Похоже на подбор доступа к аккаунту.`,
        });
        return json({
          error: "rate_limited",
          message: `Слишком много попыток. Подождите ${WINDOW_MINUTES} минут или свяжитесь с тренером.`,
        }, 429);
      }

      // Lookup profile
      let profileQuery = adminClient
        .from("profiles")
        .select("user_id, full_name, phone, email")
        .limit(1);
      if (mode === "phone") {
        profileQuery = profileQuery.eq("phone", identifier);
      } else {
        profileQuery = profileQuery.ilike("email", identifier);
      }
      const { data: profileRows } = await profileQuery;
      const profile = profileRows?.[0];

      const generic = {
        success: true,
        delivered_via: null,
        auto_login: null,
        message: "Если у аккаунта есть подтверждённая почта, ссылка для восстановления отправлена на неё. Если ничего не пришло — свяжитесь с тренером.",
      };

      if (!profile) {
        await logAttempt(identifier, false, "not_found");
        return json(generic);
      }

      // SECURITY: never let a public request change the trainer/admin password.
      const { data: privRoles } = await adminClient
        .from("user_roles")
        .select("role")
        .eq("user_id", profile.user_id)
        .in("role", ["admin", "trainer"]);
      if (privRoles && privRoles.length > 0) {
        await logAttempt(identifier, false, "privileged_blocked");
        await reportSecurityEvent(req, {
          kind: "privileged_reset_blocked",
          severity: "attack",
          detail: "Кто-то запросил сброс пароля для аккаунта тренера. Запрос заблокирован, пароль не изменён.",
        });
        return json(generic);
      }

      // Client recovery is email-only. A legacy Telegram chat is never used.
      const realEmail = profile.email && !String(profile.email).endsWith("@phone.fitness.local")
        ? String(profile.email) : null;
      if (!realEmail) {
        await logAttempt(identifier, false, "no_email");
        return json(generic);
      }

      try {
        const anon = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!);
        const { error: mailError } = await anon.auth.resetPasswordForEmail(realEmail, { redirectTo: SITE_URL });
        if (mailError) {
          console.warn("recovery email failed:", mailError.message);
          await logAttempt(identifier, false, "email_failed");
          return json(generic);
        }
      } catch (error) {
        console.warn("recovery email threw:", error);
        await logAttempt(identifier, false, "email_failed");
        return json(generic);
      }

      await logAttempt(identifier, true, "email_sent");
      return json({ ...generic, delivered_via: "email" });
    }

    // Legacy Telegram confirmation links and six-digit codes are disabled.
    if (action === "confirm_reset" || action === "request_reset" || action === "verify_and_reset") {
      return json({ error: "legacy_reset_disabled", message: "Запросите ссылку для восстановления на подтверждённую почту." }, 410);
    }

    // ACTION: trainer_reset — trainer resets client password (requires auth + trainer role)
    if (action === "trainer_reset") {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) {
        return json({ error: "Unauthorized" }, 401);
      }

      const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
      const authClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });

      const { data: { user } } = await authClient.auth.getUser();
      if (!user) {
        return json({ error: "Unauthorized" }, 401);
      }

      const { data: roleData } = await adminClient
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "trainer")
        .maybeSingle();

      if (!roleData) {
        await reportSecurityEvent(req, {
          kind: "privilege_escalation",
          severity: "attack",
          detail: "Кто-то попытался сменить пароль чужому аккаунту, не будучи тренером.",
          userId: user.id,
        });
        return json({ error: "Forbidden" }, 403);
      }

      const { client_user_id, new_password } = body;
      if (!client_user_id || !/^[0-9a-f-]{36}$/i.test(String(client_user_id)) ||
          typeof new_password !== "string" || new_password.length < 8 || new_password.length > 128) {
        return json({ error: "Password must be 8–128 characters" }, 400);
      }
      if (!(await isAssignedClient(adminClient, user.id, client_user_id))) {
        return json({ error: "Forbidden: client is not assigned to this trainer" }, 403);
      }

      const { error } = await adminClient.auth.admin.updateUserById(client_user_id, {
        password: new_password,
      });

      if (error) {
        const msg = (error.message || "").toLowerCase();
        let code = "update_failed";
        if (msg.includes("pwned") || msg.includes("compromised") || msg.includes("breach")) code = "pwned_password";
        else if (msg.includes("weak") || msg.includes("short") || msg.includes("at least")) code = "weak_password";
        return json({ error: code, message: error.message }, 400);
      }

      return json({ success: true });
    }

    // ACTION: trainer_login_link — trainer gets a one-time sign-in link to send to a client
    if (action === "trainer_login_link") {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) return json({ error: "Unauthorized" }, 401);
      const authClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user } } = await authClient.auth.getUser();
      if (!user) return json({ error: "Unauthorized" }, 401);
      const { data: roleData } = await adminClient
        .from("user_roles").select("role").eq("user_id", user.id).eq("role", "trainer").maybeSingle();
      if (!roleData) return json({ error: "Forbidden" }, 403);

      const clientId = String(body.client_user_id || "");
      if (!/^[0-9a-f-]{36}$/i.test(clientId)) return json({ error: "invalid_client" }, 400);
      if (!(await isAssignedClient(adminClient, user.id, clientId))) {
        return json({ error: "Forbidden: client is not assigned to this trainer" }, 403);
      }
      const allowed = ["https://limassol-fitness.com", "https://www.limassol-fitness.com", "https://my-fitness-coach-app.lovable.app"];
      const origin = String(body.redirect_origin || "");
      const redirectTo = (allowed.includes(origin) || /^https:\/\/[a-z0-9-]+\.lovable\.app$/.test(origin) || origin.startsWith("http://localhost"))
        ? origin + "/" : allowed[0] + "/";

      const { data: target } = await adminClient.auth.admin.getUserById(clientId);
      const email = target?.user?.email;
      if (!email) return json({ error: "no_email" }, 400);
      const { data: link, error } = await adminClient.auth.admin.generateLink({
        type: "magiclink", email, options: { redirectTo },
      });
      if (error || !link?.properties?.action_link) {
        return json({ error: "link_failed", message: error?.message }, 500);
      }
      return json({ success: true, link: link.properties.action_link });
    }

    // ACTION: change_password — authenticated user changes their own password
    if (action === "change_password") {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) {
        return json({ error: "Unauthorized" }, 401);
      }

      const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
      const authClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });

      const { data: { user } } = await authClient.auth.getUser();
      if (!user) {
        return json({ error: "Unauthorized" }, 401);
      }

      const { current_password, new_password } = body;
      if (!current_password || typeof current_password !== "string" || current_password.length > 128) {
        return json({ error: "current_password_required", message: "Введите текущий пароль" }, 400);
      }
      if (!new_password || typeof new_password !== "string" || new_password.length < 8) {
        return json({ error: "weak_password", message: "Минимум 8 символов" }, 400);
      }
      if (new_password.length > 128) {
        return json({ error: "weak_password", message: "Слишком длинный пароль" }, 400);
      }
      if (!user.email) return json({ error: "reauth_unavailable" }, 400);
      const verifyClient = createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error: reauthError } = await verifyClient.auth.signInWithPassword({
        email: user.email,
        password: current_password,
      });
      if (reauthError) return json({ error: "invalid_current_password", message: "Текущий пароль неверный" }, 403);

      const { error } = await adminClient.auth.admin.updateUserById(user.id, {
        password: new_password,
      });

      if (error) {
        const msg = (error.message || "").toLowerCase();
        let code = "update_failed";
        if (msg.includes("pwned") || msg.includes("compromised") || msg.includes("breach")) code = "pwned_password";
        else if (msg.includes("weak") || msg.includes("short") || msg.includes("at least")) code = "weak_password";
        return json({ error: code, message: error.message }, 400);
      }

      const accessToken = authHeader.replace(/^Bearer\s+/i, "");
      const { error: signOutError } = await adminClient.auth.admin.signOut(accessToken, "others");
      if (signOutError) console.warn("Could not revoke other sessions after password change:", signOutError.message);
      return json({ success: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("reset-password error:", error);
    return json({ error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
