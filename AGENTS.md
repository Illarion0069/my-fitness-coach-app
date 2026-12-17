# Architecture rules
- Do not offer Telegram bot linking to clients: automated client notifications and password recovery use confirmed email only, while Telegram remains the trainer's technical alert channel.
- Keep the trainer calendar's display slots (06:00–23:00) separate from working-hour/booking rules so personal entries are visible without expanding client availability.
- Render desktop calendars as a week grid with a single time axis and a continuous day detail view; week selections delegate to existing day actions so presentation cannot change persistence or booking rules.
- Mount decorative snowfall once at the app root with pointer events disabled and reduced-motion support; this preserves interactions and keeps animation independent of page state.
- Calculate nutrition targets in a pure shared Edge/browser policy and load identical profile, latest non-null weight and baseline answers in every nutrition view; this prevents UI and AI budgets from diverging.
- Resolve localized nutrition first-name forms in a shared server-side policy with UUID-specific overrides and a global AI fallback for unfamiliar names; this preserves personal overrides while applying the general communication style consistently.
- Mount the public floating messenger contact outside the page scroll container on desktop and mobile; offset it above mobile navigation and use shared popover/button components so scrolling and authenticated workflows remain unchanged.
- Compose the guest and trainer-facing website on desktop and mobile from the existing home, pricing and compact about sections with anchor navigation; keep trainer administration, client dashboards/preview and health assessments separate to preserve app state and booking behavior.
- Keep compact About content as a presentation mode of AboutSection, sharing translations and transformation assets with its detailed view to avoid divergent client stories.
- Open Body Measurements directly in the shared detail view, without the archived anatomy pilot, so client and trainer-preview entry paths use the same interface.
- Keep per-metric latest values and numeric entry inline in BodyMeasurementsDetail; save only the selected metric as a new history row so partial measurements never overwrite earlier results.
- Keep secondary client tabs inline in the accordion and reveal them above mobile navigation without height animation; this avoids clipped menus and unstable opening at the end of the list.
- Keep progress-photos private and show its files only through 1-hour signed URLs from src/lib/progressPhotoUrl.ts; writes are limited to the client's own trainer so body photos never leak by direct link.
- Keep legal texts in src/pages/legal/legalContent.ts as bilingual EN/RU drafts with explicit owner-approval markers; public /privacy and /terms routes render them without sign-in and never gate existing clients behind acceptance.
- Render stored avatars through StoredAvatarImg/src/lib/avatarUrl.ts (signed URL with stored-URL fallback, accepts legacy public URL or bare path); keeps display working before and after the avatars bucket goes private.
- Keep the App Store screenshot stand in screenshot-harness/ with its own Vite config, aliasing the backend client, AuthContext and analytics to offline stand-ins; it must never get a site route or enter the production build, so screenshots cannot touch live data.
- New self-registrations use a real email as the auth identity, created unconfirmed by the signup function and confirmed by emailed link; phone login falls back to the phone-login function, so legacy phone-alias accounts keep working and emails are never revealed.
- Send client notifications through _shared/clientNotify.ts using confirmed email only; never fall back to a client's Telegram. Keep schedule notices pending without an email, and keep trainer technical alerts in Telegram so channel rules live in one place.

- Keep Whoop integration code and credentials absent; retain historical tables until separately approved for deletion to avoid destroying client records.
- Ask the trainer about emailing every schedule change through the shared ScheduleNotifyPrompt (calendar and client-card schedule); it alone queues pending_notifications and queues nothing without a deliverable email, so no path notifies silently or implies Telegram.
- Confirm the stored session with the auth server in AuthContext.checkAccount (on load, on returning to the tab, and after a failed booking) and sign out locally only on account-gone answers from src/lib/accountGone.ts; a deleted account must not keep an open page, and network errors must never sign anyone out.

- Use useWideTrainerCalendar for both calendar view selection and day slot density: desktop or landscape screens at least 640px wide share the week/day presentation; scope landscape workspace widening to the trainer calendar so clients and finance remain unchanged.

- Style every screen, portal and native control from the root tokens in src/index.css (ivory/ink in :root, inverted in .dark) with radii, shadows and heading face set in tailwind.config.ts; there is no scoped marketing theme, and colour carries meaning only through the semantic tokens (success, warning, caution, info, destructive, calendar-*, chart-*, macro-*, tier-*), so no component hardcodes a palette, gradient or glow.
- Compute per-session prices and offer grouping in src/lib/pricingOffers.ts from translations.pricing; PricingSection opens booking only through the Index-level BookingModal callback, so selecting an offer never attaches a package.
