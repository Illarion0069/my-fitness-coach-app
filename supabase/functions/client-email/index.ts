// A signed-in client adds their own email: we send a 6-digit code from
// Limassol Fitness, and only a correct code saves it as the sign-in email.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { blockedResponse } from "../_shared/ipBlock.ts";
import { emailLanguage } from "../_shared/emailLanguage.ts";
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("request"),
    lang: z.enum(["ru", "en"]).optional(),
    email: z.string().trim().toLowerCase().email().max(200)
      .refine((e) => !e.endsWith("@phone.fitness.local"), "invalid_email"),
  }),
  z.object({ action: z.literal("verify"), code: z.string().regex(/^\d{6}$/) }),
]);

const CODE_MINUTES = 15;
const RESEND_SECONDS = 60;
const MAX_ATTEMPTS = 5;

async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  { const b = blockedResponse(req, corsHeaders); if (b) return b; }
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "unauthorized" }, 401);
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "unauthorized" }, 401);

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: "invalid_input", details: parsed.error.flatten().fieldErrors }, 400);
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    if (parsed.data.action === "request") {
      const email = parsed.data.email;
      const { data: profile } = await admin.from("profiles").select("preferred_language").eq("user_id", user.id).maybeSingle();
      const lang = emailLanguage(parsed.data.lang, profile?.preferred_language);
      const { data: taken } = await admin.from("profiles").select("user_id")
        .ilike("email", email).neq("user_id", user.id).limit(1);
      if (taken && taken.length) return json({ error: "email_taken" }, 409);

      const { data: prev } = await admin.from("email_verification_codes")
        .select("created_at").eq("user_id", user.id).maybeSingle();
      if (prev && Date.now() - new Date(prev.created_at).getTime() < RESEND_SECONDS * 1000) {
        return json({ error: "too_soon" }, 429);
      }

      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      const code = String(buf[0] % 1_000_000).padStart(6, "0");
      const now = new Date();
      await admin.from("email_verification_codes").upsert({
        user_id: user.id,
        email,
        code_hash: await sha256(`${user.id}:${code}`),
        attempts: 0,
        expires_at: new Date(now.getTime() + CODE_MINUTES * 60_000).toISOString(),
        created_at: now.toISOString(),
      });
      const r = await sendTemplateEmail("email-verification-code", email, {
        templateData: { code, lang },
        idempotencyKey: `email-verify-${user.id}-${now.getTime()}`,
        essential: true,
      });
      if (!r.sent) return json({ error: "not_delivered", reason: r.reason }, 422);
      return json({ success: true });
    }

    // verify
    const { data: row } = await admin.from("email_verification_codes")
      .select("*").eq("user_id", user.id).maybeSingle();
    if (!row || new Date(row.expires_at).getTime() < Date.now()) return json({ error: "expired" }, 410);
    if (row.attempts >= MAX_ATTEMPTS) return json({ error: "too_many_attempts" }, 429);
    if ((await sha256(`${user.id}:${parsed.data.code}`)) !== row.code_hash) {
      await admin.from("email_verification_codes").update({ attempts: row.attempts + 1 }).eq("user_id", user.id);
      return json({ error: "wrong_code" }, 400);
    }

    const { error: authErr } = await admin.auth.admin.updateUserById(user.id, { email: row.email, email_confirm: true });
    if (authErr) {
      const msg = authErr.message.toLowerCase();
      if (msg.includes("already") || msg.includes("exists")) return json({ error: "email_taken" }, 409);
      console.error("updateUserById failed:", authErr.message);
      return json({ error: "update_failed" }, 500);
    }
    await admin.from("profiles").update({ email: row.email }).eq("user_id", user.id);
    await admin.from("email_verification_codes").delete().eq("user_id", user.id);
    return json({ success: true, email: row.email });
  } catch (e) {
    console.error("client-email error:", e);
    return json({ error: "server_error" }, 500);
  }
});
