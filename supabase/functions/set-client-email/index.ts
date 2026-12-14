// Trainer sets or changes a client's real email (sign-in identity + profile),
// so the client can recover the password by email and sign in with it.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { blockedResponse } from "../_shared/ipBlock.ts";
import { isAssignedClient } from "../_shared/clientAccess.ts";

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const Body = z.object({
  client_user_id: z.string().uuid(),
  email: z.string().trim().toLowerCase().email().max(200)
    .refine((e) => !e.endsWith("@phone.fitness.local"), "invalid_email"),
});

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

    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: role } = await admin.from("user_roles").select("role")
      .eq("user_id", user.id).eq("role", "trainer").maybeSingle();
    if (!role) return json({ error: "forbidden" }, 403);

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: "invalid_input", details: parsed.error.flatten().fieldErrors }, 400);
    const { client_user_id, email } = parsed.data;

    if (!(await isAssignedClient(admin, user.id, client_user_id))) return json({ error: "forbidden" }, 403);

    const { data: taken } = await admin.from("profiles").select("user_id")
      .ilike("email", email).neq("user_id", client_user_id).limit(1);
    if (taken && taken.length) return json({ error: "email_taken" }, 409);

    const { error: authErr } = await admin.auth.admin.updateUserById(client_user_id, {
      email,
      email_confirm: true,
    });
    if (authErr) {
      const msg = authErr.message.toLowerCase();
      if (msg.includes("already") || msg.includes("exists")) return json({ error: "email_taken" }, 409);
      console.error("updateUserById failed:", authErr.message);
      return json({ error: "update_failed", message: authErr.message }, 400);
    }
    const { error: profErr } = await admin.from("profiles").update({ email }).eq("user_id", client_user_id);
    if (profErr) {
      console.error("profile update failed:", profErr.message);
      return json({ error: "update_failed", message: profErr.message }, 500);
    }
    return json({ success: true, email });
  } catch (e) {
    console.error("set-client-email error:", e);
    return json({ error: "server_error" }, 500);
  }
});
