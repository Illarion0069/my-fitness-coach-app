/**
 * A browser keeps its sign-in token after the account is deleted, so the page
 * looks signed in until the token expires. The auth server is the only source
 * of truth: these answers mean the account or its session no longer exists.
 * Network failures and unknown errors must never sign anyone out.
 */
const GONE_CODES = new Set(['user_not_found', 'session_not_found', 'user_banned']);

export function isAccountGoneError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { code, status, message } = error as { code?: unknown; status?: unknown; message?: unknown };
  if (typeof code === 'string' && GONE_CODES.has(code)) return true;
  return status === 403 && typeof message === 'string' && message.includes('does not exist');
}
