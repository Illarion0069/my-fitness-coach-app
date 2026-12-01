# App Store screenshot stand (local only)

Renders the real client screens (dashboard, booking, nutrition diary, body measurements, achievements)
with invented data. It is not part of the website: no route, not in the site build, never published.

- Backend client, sign-in, analytics/ads and error reporting are replaced by local stand-ins.
- Every write and backend function call is refused; only achievements read from a local fixture.
- Requests leaving 127.0.0.1 are blocked in the page and in the capture script (web fonts excepted).

Run:

    bunx vite --config screenshot-harness/vite.config.ts      # http://127.0.0.1:8090/?lang=en|ru
    python3 screenshot-harness/capture.py en                    # and: ... ru

Output: `screenshot-harness/out/<lang>/1-dashboard … 5-achievements.png`, 1290×2796 (6.7" iPhone).
Edit `fixtures.ts` to change the demo data.
