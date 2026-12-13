export async function verifyTurnstile(req: Request, token: unknown): Promise<boolean> {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  const enforced = Deno.env.get("TURNSTILE_ENFORCE") === "true";
  // Public account/recovery routes fail closed: missing configuration must not
  // silently reopen direct automated account creation.
  if (!secret || !enforced) return false;
  if (typeof token !== "string" || token.length === 0 || token.length >= 4096) return false;

  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  const ip = req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (ip) form.append("remoteip", ip);

  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
    });
    return (await response.json())?.success === true;
  } catch {
    return false;
  }
}
