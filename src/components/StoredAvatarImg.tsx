import { useEffect, useState } from 'react';
import { signedAvatarUrl } from '@/lib/avatarUrl';

interface Props { url: string; alt: string; className?: string }

/**
 * Shows a stored avatar. Starts with the stored URL (works while the bucket is public),
 * switches to a signed URL when available, re-signs before expiry and on load errors,
 * and falls back to the stored URL if signing fails.
 */
export default function StoredAvatarImg({ url, alt, className }: Props) {
  const [src, setSrc] = useState(url);
  const [retried, setRetried] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setSrc(url);
    setRetried(false);
    const resolve = async (force = false) => {
      const signed = await signedAvatarUrl(url, force);
      if (cancelled || !signed) return;
      setSrc(signed.url);
      const wait = Math.max(60_000, signed.expiresAt - Date.now() - 5 * 60_000);
      timer = setTimeout(() => resolve(true), wait);
    };
    resolve();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [url]);

  const onError = async () => {
    if (retried) { if (src !== url) setSrc(url); return; }
    setRetried(true);
    const signed = await signedAvatarUrl(url, true);
    setSrc(signed && signed.url !== src ? signed.url : url);
  };

  return <img src={src} alt={alt} className={className} onError={onError} />;
}
