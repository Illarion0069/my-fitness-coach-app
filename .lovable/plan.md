# App Store: иконка и 5 скриншотов — план (только чтение)

Ничего не изменено. Рабочая база не запрашивалась.

## 1. Иконка: фактические файлы

Используются сейчас:
- `public/favicon.png` — `index.html:14` (`rel="icon"`)
- `public/logo-192.png` — `index.html:15` (`apple-touch-icon`) и `public/manifest.json`
- `public/logo-512.png` — `public/manifest.json`
- `public/og-image.jpg` — превью для соцсетей, это не иконка, не трогать

Не трогать (это не иконка приложения): `src/assets/trainer-logo.png` (WelcomeModal, RegistrationBanner, OAuthConsent), `src/assets/achievement-logo.png` и `src/assets/badges/*` (достижения), `trainer-photo.jpg`, `trainer-avatar.jpg`, `illarion-head-*.png`.

Минимальные изменения после загрузки оригинала 1024×1024 (без перерисовки, только уменьшение):
1. Сохранить оригинал как исходник для App Store (не в `public/`).
2. Пересобрать из него `public/logo-512.png`, `public/logo-192.png`, `public/favicon.png` (64×64).
3. Добавить `public/apple-touch-icon.png` 180×180 и указать его в `index.html:15`.
4. В `manifest.json` поменять только иконки: `purpose: "any maskable"` разделить на две записи (`any` и `maskable`), так как надпись у края может обрезаться маской Android. Остальные поля не трогать.
5. Для App Store 1024×1024 без прозрачности и без скруглений; это проверяется по файлу.

## 2. Скриншоты: какой экран для какого слогана

| Слоган | Экран (компонент) |
|---|---|
| Your training. Your schedule. | `ClientSchedule.tsx` + `SessionWidget.tsx` в `ClientDashboard.tsx` |
| Fuel your performance. | `NutritionDiary.tsx` (кольца калорий, БЖУ, оценка дня) |
| See your progress. | `BodyMeasurementsDetail.tsx` (графики замеров) |
| Stay consistent. | `AchievementsWidget.tsx` (медали, серии) |
| Your fitness. In one place. | `ClientDashboard.tsx` целиком |

## 3. Зависимость от backend

Все пять экранов напрямую обращаются к backend через `@/integrations/supabase/client` и `useAuth()` из `src/contexts/AuthContext.tsx`:
- ClientSchedule: чтение записей, `book-session`, `restore-session`, запись в `pending_notifications` (уведомления)
- SessionWidget, ClientDashboard: пакеты, ledger, профиль, live-подписки
- NutritionDiary: `nutrition_logs`, `food_photos`, хранилище, `validate-food-photo` (AI)
- BodyMeasurementsDetail: `body_measurements` (чтение/запись)
- AchievementsWidget: `check-achievements`
- Аналитика: `src/lib/gtag.ts`, `src/lib/analytics.ts`, `ConsentBanner`; ошибки: `src/lib/errorReporter.ts` (пишет в базу и Telegram)

## 4. Безопасный способ: отдельный локальный harness

- Отдельная папка `screenshot-harness/` со своим `index.html`, `main.tsx` и `vite.screenshot.config.ts`. Не входит в обычную сборку и `App.tsx`, нет маршрута на рабочем сайте.
- В этой конфигурации подмена модулей через alias:
  - `@/integrations/supabase/client` → фейковый клиент, который отдаёт синтетические строки из fixtures и бросает ошибку на любой insert/update/delete/invoke/storage/channel — так запись невозможна в принципе.
  - `@/contexts/AuthContext` → синтетический клиент «Alex Demo», без входа.
  - `@/lib/gtag`, `@/lib/analytics`, `@/lib/errorReporter`, `@/lib/scheduleNotifications` → пустые заглушки.
- Дополнительная страховка: в harness перехватывать `fetch`/`WebSocket` и блокировать всё, кроме localhost; Playwright запускать с `route("**/*")`, обрывающим внешние запросы, и проверять, что их ноль.
- Рендерятся настоящие компоненты без изменений, поэтому скриншоты совпадают с реальным интерфейсом. Слоганы добавляются поверх кадра отдельным шагом.
- Снимки Playwright: 1290×2796 (iPhone 6.7") с safe area, EN, тёмная тема.
- Fixtures: вымышленные имена, без фото клиентов; фото еды — только с явного согласия владельца или без них.

## 5. Ограничения

- Нужно сначала прочитать компоненты целиком, чтобы fixtures покрыли все поля; некоторые экраны могут иметь ветки загрузки, которые проще показать только через fixtures.
- Аватар и фото: только синтетические или тренерские материалы с разрешения.
- Apple требует, чтобы скриншоты отражали реальное приложение: harness это обеспечивает, но итоговую приемлемость подтверждает только Apple.
- Новые файлы harness — это изменение кода (без влияния на рабочий сайт); выполняется только после согласования. Публикации не будет.
- Иконку обработать можно только после загрузки оригинала.
