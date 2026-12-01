import { supabase } from '@/integrations/supabase/client';

const BUCKET = 'progress-photos';
const SIGNED_TTL_SECONDS = 60 * 60; // 1 hour

/** Extracts the storage path from a legacy public URL, a signed URL or a bare path. */
export function progressPhotoPath(url: string | null | undefined): string | null {
  if (!url) return null;
  const withoutQuery = url.split('?')[0];
  if (!withoutQuery.includes('://')) return withoutQuery || null;
  const part = withoutQuery.split(`/${BUCKET}/`)[1];
  if (!part) return null;
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

/** Replaces photo_url with a 1-hour signed URL; rows that cannot be signed keep their value. */
export async function withSignedProgressPhotos<T extends { photo_url: string }>(rows: T[]): Promise<T[]> {
  const paths = rows.map(r => progressPhotoPath(r.photo_url));
  const valid = paths.filter((p): p is string => !!p);
  if (!valid.length) return rows;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(valid, SIGNED_TTL_SECONDS);
  if (error || !data) {
    console.error('Failed to sign progress photos', error);
    return rows;
  }
  const byPath = new Map<string, string>();
  data.forEach(e => { if (e.path && e.signedUrl) byPath.set(e.path, e.signedUrl); });
  return rows.map((row, i) => {
    const signed = paths[i] ? byPath.get(paths[i]!) : undefined;
    return signed ? { ...row, photo_url: signed } : row;
  });
}
