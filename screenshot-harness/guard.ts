// Isolation guard, loaded before any app code. Only this local server's exact origin is reachable.
const ALLOWED_SCHEMES = new Set(['data:', 'blob:']);
export const isAllowedUrl = (raw: string) => {
  let u: URL;
  try { u = new URL(raw, location.href); } catch { return false; }
  return ALLOWED_SCHEMES.has(u.protocol) || u.origin === location.origin;
};
const block = (what: string, url: string) => { throw new Error(`Harness blocked ${what}: ${url}`); };

const origFetch = window.fetch.bind(window);
window.fetch = (input: any, init?: any) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (!isAllowedUrl(url)) return Promise.reject(new Error(`Harness blocked fetch: ${url}`));
  return origFetch(input, init);
};
const origOpen = XMLHttpRequest.prototype.open;
XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: any[]) {
  if (!isAllowedUrl(String(url))) block('XHR', String(url));
  return (origOpen as any).call(this, method, url, ...rest);
} as any;
// No WebSocket or EventSource at all (dev hot-reload is switched off for the stand).
(window as any).WebSocket = function (url: string) { block('WebSocket', url); };
(window as any).EventSource = function (url: string) { block('EventSource', url); };
navigator.sendBeacon = () => false;
if ('serviceWorker' in navigator) {
  Object.defineProperty(navigator.serviceWorker, 'register', { value: () => Promise.reject(new Error('Harness blocked service worker')) });
}

const params = new URLSearchParams(location.search);
localStorage.setItem('app_lang', params.get('lang') === 'ru' ? 'ru' : 'en');
// Screenshots show the finished app, so first-run tips read as already seen.
localStorage.setItem('tier_badge_seen', '1');
localStorage.setItem('test2_banner_dismissed', '1');
const origGet = Storage.prototype.getItem;
Storage.prototype.getItem = function (k: string) {
  if (/^hint_seen_|_hint_seen$/.test(k)) return '1';
  return origGet.call(this, k);
};
