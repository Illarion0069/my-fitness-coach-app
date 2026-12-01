# Architecture rules
- Calculate nutrition targets in a pure shared Edge/browser policy and load identical profile, latest non-null weight and baseline answers in every nutrition view; this prevents UI and AI budgets from diverging.
- Resolve localized nutrition first-name forms in a shared server-side policy with UUID-specific overrides and a global AI fallback for unfamiliar names; this preserves personal overrides while applying the general communication style consistently.
- Mount the public floating messenger contact outside the page scroll container on desktop and mobile; offset it above mobile navigation and use shared popover/button components so scrolling and authenticated workflows remain unchanged.
- Compose the guest and trainer-facing website on desktop and mobile from the existing home, pricing and compact about sections with anchor navigation; keep trainer administration, client dashboards/preview and health assessments separate to preserve app state and booking behavior.
- Keep compact About content as a presentation mode of AboutSection, sharing translations and transformation assets with its detailed view to avoid divergent client stories.
- Open Body Measurements directly in the shared detail view, without the archived anatomy pilot, so client and trainer-preview entry paths use the same interface.
- Keep per-metric latest values and numeric entry inline in BodyMeasurementsDetail; save only the selected metric as a new history row so partial measurements never overwrite earlier results.
- Keep secondary client tabs inline in the accordion and reveal them above mobile navigation without height animation; this avoids clipped menus and unstable opening at the end of the list.
- Keep progress-photos private and show its files only through 1-hour signed URLs from src/lib/progressPhotoUrl.ts; writes are limited to the client's own trainer so body photos never leak by direct link.
