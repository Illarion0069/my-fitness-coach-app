// Manually blocked attacker IPs. Add an address here and redeploy affected functions.
export const BLOCKED_IPS = new Set<string>([
  "138.199.52.75", // 2026-12-14: automated password-reset / account attacks
]);

export function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("cf-connecting-ip") ||
    "unknown"
  );
}

export function blockedResponse(req: Request, cors: Record<string, string>): Response | null {
  if (!BLOCKED_IPS.has(clientIp(req))) return null;
  return new Response(JSON.stringify({ error: "forbidden" }), {
    status: 403,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}
