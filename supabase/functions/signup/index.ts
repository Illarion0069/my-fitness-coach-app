import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { blockedResponse } from "../_shared/ipBlock.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  { const __b = blockedResponse(req, corsHeaders); if (__b) return __b; }
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { email, password, full_name, phone, captchaToken } = await req.json();

    // Bot protection: enforced only when the secret AND the explicit enable
    // flag are both set, so the site can be rolled out before it turns on.
    const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY");
    const turnstileEnforced = Deno.env.get("TURNSTILE_ENFORCE") === "true";
    if (turnstileSecret && turnstileEnforced) {
      let ok = false;
      if (typeof captchaToken === "string" && captchaToken.length > 0 && captchaToken.length < 4096) {
        const form = new FormData();
        form.append("secret", turnstileSecret);
        form.append("response", captchaToken);
        const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
        if (ip) form.append("remoteip", ip);
        try {
          const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
          ok = (await r.json())?.success === true;
        } catch { ok = false; }
      }
      if (!ok) {
        return new Response(JSON.stringify({ error: "Security check failed. Please refresh the page and try again." }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    if (!email || !password) {
      return new Response(JSON.stringify({ error: "Email and password are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (password.length < 6) {
      return new Response(JSON.stringify({ error: "Password must be at least 6 characters" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Check if user already exists
    const { data: existingUsers } = await adminClient.auth.admin.listUsers();
    const exists = existingUsers?.users?.some((u) => u.email === email);
    if (exists) {
      return new Response(
        JSON.stringify({ error: "User already registered" }),
        { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create user via Admin API (bypasses HaveIBeenPwned check)
    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name, phone },
    });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 422,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Sign in the user to get a session
    const { data: signInData, error: signInError } = await adminClient.auth.signInWithPassword({
      email,
      password,
    });

    // Even if sign-in after creation fails, user is created
    return new Response(
      JSON.stringify({
        user: data.user,
        session: signInData?.session ?? null,
        signInError: signInError?.message ?? null,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
