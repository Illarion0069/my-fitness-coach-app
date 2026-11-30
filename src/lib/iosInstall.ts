/** True on iPhone/iPad Safari when the app is NOT opened from the home-screen icon. */
export const isIosSafariBrowser = (): boolean => {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const standalone = (navigator as any).standalone === true || window.matchMedia?.('(display-mode: standalone)').matches;
  if (standalone) return false;
  // In-app browsers (Instagram, WhatsApp, Telegram, Chrome iOS) can't add to Home Screen the same way
  if (/CriOS|FxiOS|EdgiOS|Instagram|FBAN|FBAV|Telegram|WhatsApp/i.test(ua)) return false;
  return true;
};
