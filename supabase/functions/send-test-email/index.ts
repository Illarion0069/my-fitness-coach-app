// Trainer-only: sends a test copy of the client notification email to the
// trainer's own address, so they can see how a letter actually looks.
// No recipient can be supplied from outside — the letter always goes to the
// caller's own profile email.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { sendLovableEmail } from "npm:@lovable.dev/email-js@0.17.0";
import { blockedResponse } from "../_shared/ipBlock.ts";
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string
  );

// Same letter, but without a sender domain: Lovable picks its own sender.
// Used only while the project's own mail domain is still unverified.
async function sendViaLovableSender(
  email: string,
  name: string,
  idempotencyKey: string
) {
  const lines = [
    `Здравствуйте, ${name}!`,
    "Это проверка, что письма от Limassol Fitness доходят до вашей почты.",
    "Так выглядят уведомления клиентам: подтверждение записи, напоминание о тренировке, сообщение о пакете.",
    "Если письмо попало в «Спам» — перенесите его во «Входящие», чтобы следующие пришли нормально.",
  ];
  const gym = {
    pin: "\u{1F4CD}",
    name: "Reload Fitness Studio",
    address: "Eleftherias 119, 3042 Limassol, Cyprus",
    mapsUrl:
      "https://www.google.com/maps/search/?api=1&query=Reload+Fitness+Studio+Eleftherias+119+Limassol",
  };
  const html = `<div style="font-family:Inter,Arial,sans-serif;background:#ffffff;padding:24px 28px;max-width:520px">
<div style="font-size:13px;letter-spacing:3px;font-weight:bold;color:#e8453c;margin:0 0 16px">LIMASSOL FITNESS</div>
<h1 style="font-size:22px;font-weight:bold;color:#111111;margin:0 0 18px">Это тестовое письмо</h1>
${lines.map((l) => `<p style="font-size:15px;color:#333333;line-height:1.5;margin:0 0 10px">${esc(l)}</p>`).join("\n")}
<p style="font-size:14px;color:#333333;line-height:1.5;margin:18px 0 4px">${gym.pin} ${esc(gym.name)} — ${esc(gym.address)}</p>
<p style="font-size:14px;margin:0 0 10px"><a href="${gym.mapsUrl}" style="color:#e8453c">Открыть в Google Картах</a></p>
<p style="font-size:12px;color:#999999;margin:28px 0 0"><a href="https://limassol-fitness.com" style="color:#e8453c">limassol-fitness.com</a></p>
</div>`;

  await sendLovableEmail(
    {
      to: email,
      subject: "Тестовое письмо Limassol Fitness",
      html,
      text: ["Это тестовое письмо Limassol Fitness", ...lines].join("\n\n"),
      purpose: "transactional",
      label: "test-email",
      idempotency_key: idempotencyKey,
    },
    {
      apiKey: Deno.env.get("LOVABLE_API_KEY")!,
      sendUrl: Deno.env.get("LOVABLE_SEND_URL"),
    }
  );
}

Deno.serve(async (req) => {
  {
    const b = blockedResponse(req, corsHeaders);
    if (b) return b;
  }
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
    const { data: role } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "trainer")
      .maybeSingle();
    if (!role) return json({ error: "forbidden" }, 403);

    const { data: profile } = await admin
      .from("profiles")
      .select("email, full_name")
      .eq("user_id", user.id)
      .maybeSingle();

    const email = (profile?.email || user.email || "").trim().toLowerCase();
    if (
      !email ||
      email.endsWith("@phone.fitness.local") ||
      email.endsWith("@limassol-fitness.local")
    ) {
      return json({ error: "no_real_email" }, 400);
    }

    const name = profile?.full_name || "тренер";
    const key = `test-email-${user.id}-${Date.now()}`;

    try {
      const result = await sendTemplateEmail("client-notification", email, {
        templateData: {
          subject: "Тестовое письмо Limassol Fitness",
          heading: "Это тестовое письмо",
          lang: "ru",
          lines: [
            `Здравствуйте, ${name}!`,
            "Это проверка, что письма от Limassol Fitness доходят до вашей почты.",
            "Так выглядят уведомления клиентам: подтверждение записи, напоминание о тренировке, сообщение о пакете.",
            "Если письмо попало в «Спам» — перенесите его во «Входящие», чтобы следующие пришли нормально.",
          ],
        },
        idempotencyKey: key,
      });
      return json({ ...result, to: email, via: "limassol-fitness.com" });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (!message.includes("domain_not_verified")) throw e;

      await sendViaLovableSender(email, name, key);
      return json({ sent: true, to: email, via: "lovable-default-sender" });
    }
  } catch (e) {
    console.error("send-test-email error:", e);
    return json(
      { error: "server_error", message: e instanceof Error ? e.message : String(e) },
      500
    );
  }
});
