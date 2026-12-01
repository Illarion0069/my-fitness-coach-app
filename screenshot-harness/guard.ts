// Network guard first: any request that is not to this local server is blocked.
const origFetch = window.fetch.bind(window);
window.fetch = (input: any, init?: any) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.href);
  if (url.origin !== location.origin) return Promise.reject(new Error(`Harness blocked ${url.origin}`));
  return origFetch(input, init);
};
const OrigWS = window.WebSocket;
(window as any).WebSocket = function () { throw new Error('Harness blocked WebSocket'); } as any;
void OrigWS;

const params = new URLSearchParams(location.search);
localStorage.setItem('app_lang', params.get('lang') === 'ru' ? 'ru' : 'en');

// Screenshots show the finished app, so first-run hints are marked as seen.
for (const id of ['client_settings', 'balance_history', 'buy_sessions', 'illarion_face_ios_install_v1']) localStorage.setItem(`hint_seen_${id}`, '1');
localStorage.setItem('tier_badge_seen', '1');
localStorage.setItem('test2_banner_dismissed', '1');
// Any hint_seen_* or *_hint_seen key reads as "seen", so no first-run tips cover the screens.
const origGet = Storage.prototype.getItem;
Storage.prototype.getItem = function (k: string) {
  if (/^hint_seen_|_hint_seen$/.test(k)) return '1';
  return origGet.call(this, k);
};
