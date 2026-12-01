import { supabase } from '@/integrations/supabase/client';

const BUCKET = 'avatars';
export const AVATAR_SIGNED_TTL_SECONDS = 60 * 60; // 1 hour
const REFRESH_MARGIN_MS = 5 * 60 * 1000; // re-sign 5 min before expiry

/** Storage path from a legacy public URL, a signed URL or a bare path; null for foreign URLs. */
export function avatarPath(url: string | null | undefined): string | null {
  if (!url) return null;
  const withoutQuery = url.split('?')[0].split('#')[0];
  if (!withoutQuery.includes('://')) return withoutQuery.replace(/^\/+/, '') || null;
  const m = withoutQuery.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/avatars\/(.+)$/);
  if (!m) return null;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
}

/** Cache-busting query (?t=...) kept from the stored URL so a replaced avatar is not served stale. */
export function avatarVersion(url: string | null | undefined): string | null {
  if (!url || !url.includes('?')) return null;
  return new URLSearchParams(url.split('?')[1]).get('t');
}

/** True when a cached signature still has more than the refresh margin left. */
export function isSignatureFresh(expiresAt: number, now = Date.now()): boolean {
  return expiresAt - now > REFRESH_MARGIN_MS;
}

const cache = new Map<string, { url: string; expiresAt: number }>();

/**
 * Signed URL for a stored avatar, or null when it cannot be signed
 * (foreign URL, no access, offline). Callers keep the stored URL as fallback,
 * which works while the bucket is public.
 */
export async function signedAvatarUrl(stored: string | null | undefined, force = false): Promise<{ url: string; expiresAt: number } | null> {
  const path = avatarPath(stored);
  if (!path) return null;
  const key = `${path}|${avatarVersion(stored) ?? ''}`;
  const hit = cache.get(key);
  if (!force && hit && isSignatureFresh(hit.expiresAt)) return hit;
  try {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, AVATAR_SIGNED_TTL_SECONDS);
    if (error || !data?.signedUrl) return null;
    const entry = { url: data.signedUrl, expiresAt: Date.now() + AVATAR_SIGNED_TTL_SECONDS * 1000 };
    cache.set(key, entry);
    return entry;
  } catch {
    return null;
  }
}
