import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "npm:zod@3.23.8";
import { blockedResponse } from "../_shared/ipBlock.ts";
import { verifyTurnstile } from "../_shared/turnstile.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ALLOWED_REDIRECT_HOSTS = [
  "limassol-fitness.com",
  "www.limassol-fitness.com",
  "my-fitness-coach-app.lovable.app",
];

const Body = z.object({
  email: z.string().trim().toLowerCase().email().max(255)
    .refine((e) => !e.endsWith("@phone.fitness.local"), "invalid email"),
  password: z.string().min(6).max(128),
  full_name: z.string().trim().min(1).max(100),
  phone: z.string().trim().regex(/^\+?[0-9]{6,16}$/),
  captchaToken: z.string().min(1).max(4096),
  lang: z.enum(["ru", "en"]).default("en"),
  redirectTo: z.string().url().max(500).optional(),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function safeRedirect(url?: string): string {
  const fallback = "https://limassol-fitness.com";
  if (!url) return fallback;
  try {
    const u = new URL(url);
    const host = u.hostname;
    const ok = ALLOWED_REDIRECT_HOSTS.includes(host) ||
      (host.endsWith(".lovable.app") && host.includes("08bea299-c81b-4786-af0f-083833241396"));
    return ok && u.protocol === "https:" ? u.origin : fallback;
  } catch {
    return fallback;
  }
}

Deno.serve(async (req) => {
  { const __b = blockedResponse(req, corsHeaders); if (__b) return __b; }
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const raw = await req.json().catch(() => null);
    if (!(await verifyTurnstile(req, raw?.captchaToken))) {
      console.warn("signup rejected: security check failed");
      return json({ error: "Security check failed. Please refresh the page and try again." }, 403);
    }
    const parsed = Body.safeParse(raw);
    if (!parsed.success) {
      console.warn("signup rejected: invalid fields", JSON.stringify(parsed.error.flatten().fieldErrors));
      return json({ error: "Invalid registration details", fields: parsed.error.flatten().fieldErrors }, 400);
    }
    const { email, password, full_name, phone, redirectTo, lang } = parsed.data;

    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const digits = phone.replace(/[^0-9]/g, "");
    const { data: phoneTaken, error: phoneLookupError } = await admin.from("profiles").select("id")
      .in("phone", [phone, `+${digits}`, digits]).limit(1);
    if (phoneLookupError) {
      console.error("signup phone lookup failed", phoneLookupError.message);
      return json({ error: "Registration failed" }, 500);
    }
    if (phoneTaken && phoneTaken.length > 0) {
      console.warn("signup rejected: phone already registered");
      return json({ error: "User already registered" }, 422);
    }

    // Account stays unconfirmed until the client clicks the link in the email.
    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: false,
      user_metadata: { full_name, phone, preferred_language: lang },
    });
    if (error) {
      const dup = /already|registered|exists/i.test(error.message);
      console.error("signup account creation failed", error.message);
      return json({ error: dup ? "User already registered" : "Registration failed" }, 422);
    }

    if (created.user) {
      const { error: languageError } = await admin.from("profiles").update({ preferred_language: lang }).eq("user_id", created.user.id);
      if (languageError) console.error("signup language save failed", languageError.message);
    }

    const anon = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: sendError } = await anon.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: safeRedirect(redirectTo) },
    });
    if (sendError) console.error("signup confirmation email failed", sendError.message);

    return json({ needsConfirmation: true, emailSent: !sendError });
  } catch (_err) {
    return json({ error: "Registration failed" }, 500);
  }
});
