import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "npm:zod@3.23.8";
import { blockedResponse } from "../_shared/ipBlock.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const Body = z.object({
  phone: z.string().trim().regex(/^\+?[0-9]{6,16}$/),
  password: z.string().min(1).max(128),
});

// Signs in clients whose account email is a real address by their phone number,
// without ever revealing which email belongs to a phone.
Deno.serve(async (req) => {
  { const __b = blockedResponse(req, corsHeaders); if (__b) return __b; }
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Invalid login credentials" }, 400);
    const { phone, password } = parsed.data;
    const digits = phone.replace(/[^0-9]/g, "");

    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: rows } = await admin.from("profiles").select("email")
      .in("phone", [phone, `+${digits}`, digits]).limit(2);
    const email = rows?.length === 1 ? rows[0].email : null;
    if (!email || email.endsWith("@phone.fitness.local")) return json({ error: "Invalid login credentials" }, 401);

    const anon = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await anon.auth.signInWithPassword({ email, password });
    if (error) {
      const unconfirmed = /not confirmed/i.test(error.message);
      return json({ error: unconfirmed ? "Email not confirmed" : "Invalid login credentials" }, 401);
    }
    return json({ session: data.session });
  } catch (_err) {
    return json({ error: "Invalid login credentials" }, 500);
  }
});
