# App Store screenshot stand (local only)

Renders the real client screens (dashboard, booking, nutrition diary, body measurements, achievements)
with invented data. It is not part of the website: no route, not in the site build, never published.

- Backend client, sign-in, analytics/ads and error reporting are replaced by local stand-ins.
- Every write and backend function call is refused; only achievements read from a local fixture.
- Requests leaving 127.0.0.1 are blocked in the page and in the capture script (web fonts excepted).

Isolation: strict same-origin check for fetch/XHR, no WebSocket/EventSource/sendBeacon/service workers, a
Content-Security-Policy limited to this server, and capture.py aborts every outside request and runs a self-test first.
Fonts are served locally from ./fonts (Bebas Neue, Inter, Oswald — SIL Open Font License); the site's web-font import
is stripped for the stand only.

Run:

    bunx vite --config screenshot-harness/vite.config.ts      # http://127.0.0.1:8090/?lang=en|ru
    python3 screenshot-harness/capture.py en                    # and: ... ru

    python3 screenshot-harness/compose.py en                    # designed App Store layouts

Output (1290×2796, 6.7" iPhone): clean screens in `out/<lang>/clean/`, designed images in `out/<lang>/final/`.
Edit `fixtures.ts` to change the demo data. Add `&state=empty|recurring|exhausted|expired|inactive|today` to the address to check the dashboard in its other states.
