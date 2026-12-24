# Task roadmap

## Email-only client notifications (2026-12-14)
- [x] Remove every client Telegram fallback, including password recovery and legacy bot linking.
- [x] Keep schedule notices pending when no confirmed email exists; decouple email sends from trainer Telegram availability.
- [x] Update client/trainer copy and remove client bot links; keep personal trainer contact links.
- [x] Add channel-policy tests, deploy affected functions, and verify without live client sends: 5 Deno tests, 85 app tests, browser recovery flow and safe live rejection checks.

# Desktop adaptation
- [x] Fix Telegram onboarding detection on return from the bot; five tests and desktop/mobile browser checks verify automatic advance with synthetic data and no live messages.
- [x] Replace rejected split-day calendar with reference-based week/day presentation, preserving all records and save handlers; verify populated views without booking/client writes.
- [x] Correct desktop calendar composition and centered trainer navigation; add clickable finance details without changing calculations or live records.
- [x] Make trainer Clients, Calendar and Finance use the laptop screen with wider multi-column layouts while preserving mobile behavior and all calendar interactions.
- [x] Calculate monthly profit as personal-training income minus recorded expenses; add separate dated expense entries and verify desktop/mobile finance flows without changing live financial records.
- [x] Unify personalized nutrition targets and AI advice from profile, latest weight and baseline questionnaire; verified shared calculations and trainer own dashboard/diary without live-client writes.
- [x] Extend affectionate localized first-name addresses to every nutrition client, preserving serious advice and personal overrides; verify without generating live-client reports.
- [x] Apply Eugene Valuev's approved playful first-name address only to his profile, keeping nutrition advice serious; verify policy isolation without generating live-client reports.
- [x] Remove body model and simplify measurement entry to an inline selected metric; verify phone and desktop without live-client writes.
- [x] Update mobile welcome guide for the single-page website and verify trainer website anchor navigation without changing calendar/client workflows.
- [x] Combine public mobile Home, Pricing and compact About with anchor navigation; hide Shop everywhere without deleting data.
- [x] Verify mobile scrolling, navigation, contact, booking opening and desktop regression without sending live bookings.
- [x] Add and verify approved mobile floating contact button above bottom navigation, preserving other mobile behavior.
- [x] Explain contact-button visibility in the user's uploaded screenshot without changing mobile behavior.
- [ ] Correct existing advertising measurement using approved regional consent banner; blocked on Google Analytics connection for the existing booking goal.
- [ ] Verify live booking measurement before advertising correction/launch approval; preserve current budget unless explicitly approved otherwise.
- [x] Diagnose contact-button visibility: present on public desktop preview, absent from published site; mobile remains unchanged under the standing restriction.
- [x] Review current Google Ads spending, delivery, targeting and booking measurement; report evidence and next action.
- [x] Add fixed public desktop contact button while preserving avatar and mobile behavior; verify scrolling and messenger links.
- [x] Inspect Google Ads access and readiness; report live serving, rejected phone/logo assets and unverified conversion tracking.
- [x] Redesign private body pilot with distinct male/female anatomy, fluid region interaction and streamlined controls; verify without data writes.
- [x] Replace private body viewer with detailed interactive 2D muscular anatomy and verify phone use without data writes.
- [x] Integrate private body viewer into Body Measurements with phone-friendly controls and smoother anatomy; verify without data writes.
- [x] Build private interactive measurement body pilot in trainer's own client view, without changing client data.
- [x] Verify body selections, history changes and restricted visibility across screen sizes.
- [x] Combine public desktop home, pricing and compact about with anchored navigation.
- [x] Expand desktop layouts while preserving mobile and signed-in workflows.
- [x] Verify public navigation, real slot selection, guest form, sign-in opening and desktop/mobile layouts without submitting a live booking or sending notifications.
## Защита регистрации (Turnstile)
- [x] Проверка «я не робот» в форме регистрации и в функции регистрации (включается при наличии ключей)
- [x] Ключи Cloudflare получены: Site Key в коде, Secret Key в защищённом хранилище
- [x] Проверка отложена переключателем TURNSTILE_ENFORCE, чтобы не сломать регистрацию до публикации
- [x] Сайт опубликован (2026-12-13 22:45 UTC, коммит b18a73b); виджет Turnstile виден в форме на limassol-fitness.com без ошибки домена
- [x] Включить TURNSTILE_ENFORCE=true: функция регистрации отвечает 403 без токена проверки
- [x] Отключить прямую публичную регистрацию в системе входа: проверочный запрос получает 422 signup_disabled; защищённая форма использует Admin API, существующие входы и гостевые бронирования не затронуты; новые регистрации через Google отключены по выбору владельца
- [ ] Подтвердить владельцем, что реальный посетитель проходит чекбокс и регистрируется (автоматическая проверка Cloudflare не проходит)
- [ ] Исправить критичные находки полной проверки безопасности (по согласованию с владельцем)
- [x] Полностью отключён неиспользуемый AI booking assistant: скрытый интерфейс оставлен выключенным, развёрнутый серверный вызов возвращает 410 без обращения к Anthropic или записи бронирований; прямой вызов проверен.

## Инцидент 2026-12-13: захват аккаунта тренера через сброс пароля
- [x] Закрыт обход: функция сброса пароля больше не возвращает новый пароль тому, кто его запросил; пароль приходит только в Telegram владельца. Проверено прямым вызовом — ответ без пароля.
- [x] Все сессии аккаунта тренера сброшены вместе с выдачей нового пароля; чужой вход от 23:20 UTC больше не активен, новых обращений с адреса атак нет.
- [x] Добавить проверку «я не робот» в форму восстановления пароля; без неё сервер не начинает сброс, пароль меняется только после одноразовой ссылки в Telegram.

## Полное устранение находок безопасности (2026-12-14)
- [x] Отключить неиспользуемый шестизначный сброс пароля; проверять текущий пароль на сервере и завершать другие сеансы после смены.
- [x] Привязать все действия тренера к назначенному клиенту: пароль, вход по ссылке, удаление, записи, возвраты, питание и сообщения.
- [x] Усилить привязку Telegram криптостойкими одноразовыми кодами и серверным ограничением попыток; убрать содержимое сообщений из журналов.
- [x] Исключить самоназначение оценок, задних дат и наград; бесплатные занятия начислять только по серверным результатам.
- [x] Полностью закрыть серверный приём сообщений и файлов замороженного гостевого чата, сохранив код для будущего включения.
- [x] Привязать отчёты об ошибках к реальной сессии, нейтрализовать формулы в CSV и ограничить служебные проверки ролей.
- [ ] Добавить и запустить проверки правил безопасности, развернуть функции, проверить отказы без действий с реальными клиентами и повторить сканирование: 82 теста и безопасные живые отказы проверены, быстрый скан чист; глубокий повторный скан запущен.

## Возврат групповых занятий и два предупреждения безопасности (2026-12-14)
- [x] Полностью вернуть создание, отображение, уведомления, тексты и отдельный финансовый блок групповых занятий Reload; больше не удалять их без прямого запроса владельца. Проверены 4 существующие записи на неделе, создание события без сохранения, финансовый блок и 85 тестов; функция уведомлений развёрнута.
- [x] Разрешать AI-анализ только фотографий из личной папки клиента; добавить проверки чужих и некорректных путей.
- [x] Убрать имена клиентов и время занятий из технических журналов напоминаний, сохранив сами напоминания тренеру; также убрать личные данные формы записи и ответа Telegram из журналов.
- [x] Запустить 6 новых и 85 существующих тестов, проверить календарь и финансы, получить безопасный отказ 403 для чужого пути, развернуть 6 функций; две находки отмечены исправленными.

## Удаление Whoop (2026-12-14)
- [x] Удалить оставшиеся упоминания, неиспользуемое шифрование и три ключа Whoop; не менять групповые занятия и исторические данные.
- [x] Подтвердить отсутствие трёх работающих функций Whoop: все отвечают 404 NOT_FOUND.
- [x] Проверить сайт, кабинет тренера, клиентский просмотр и настройки без Whoop; 85 тестов прошли, сборка чистая.

## Шаблон рассылки Gmail (2026-12-15)
- [x] Подготовить готовый к вставке HTML-шаблон письма с логотипом сайта и помеченными редактируемыми фразами; проверить вёрстку и копирование в окно письма без отправки реальных писем.
- [x] Добавить логотип сайта в шаблоны писем (уведомление клиенту и код подтверждения), отрисовать их локально и проверить вид; передеплоить функции отправки, чтобы логотип появлялся в реальных письмах.

## Редизайн публичного сайта в черновике (2026-12-17)
- [x] Главная, цены, «Обо мне» и шапка в стиле «бумага и чернила»; сравнение пяти тарифов с точной ценой за занятие; проверено на 375 px и 1280 px, RU/EN, обе темы.
- [x] Срок пакета на 20 тренировок: «3 месяца с активации», как в юридическом тексте; консультация за 50 € сохраняет название.
- [x] Перенести стиль «бумага и чернила» на всё приложение: запись, кабинеты клиента и тренера, окна, уведомления, служебные страницы; убрать градиенты, свечения и старые цвета; проверить на примерных аккаунтах черновика без реальных действий.
- [x] Кабинет клиента как план дня: ближайшая настоящая тренировка, остаток и запись на первом экране телефона; питание, замеры, неделя и остальное ниже; проверено на выдуманных данных (пусто, еженедельная запись, исчерпан, истёк, не активен, сегодня).

## Перенос тренировок (2026-12-20)
- [x] Сделать явное сохранение введённого времени и отличить удаление дня от переноса.
- [x] Добавить автопрокрутку при перетаскивании и проверку ошибок сохранения без изменения реальных записей.
- [x] Проверить перенос отдельного дня, серии, отказ сохранения и прокрутку на телефоне и компьютере.

## Рекомендации после загрузки еды (2026-12-24)
- [x] Сделать ожидание и готовность рекомендаций заметными сразу после добавления еды (плашка «подождите» → «прочитайте рекомендации»); телефон и компьютер проверены на английском без реальных данных клиентов, русский текст добавлен, отдельный браузерный прогон RU не выполнен.
- [x] База проверена; владелец отклонил Tiny → Mini. Размер и задачи не менялись, отчёт в Файлах.

## Новый вид рекомендаций после фото (черновик, 2026-12-24)
- [x] Один блок рекомендаций в дневнике клиента: статус разбора, первая мысль, кнопка «Читать рекомендации» и нижнее окно с полным текстом; режим тренера без изменений.
- [x] Демо на вымышленных данных по адресу /demo/nutrition; проверено на экранах iPhone на русском и английском.
- [ ] Ждёт решения владельца: принять черновик; вид тренера в браузере не проверялся.
- [ ] Ждёт решения владельца: предложения по ускорению разбора (в отчёте), в код не внесены.

## Язык рекомендаций (2026-12-24)
- [x] Разделить все тексты рекомендаций на RU/EN; запретить подстановку другого языка.
- [x] Добавить перевод старых сохранённых текстов без пересчёта оценок и уведомлений.
- [x] 165 тестов, серверная проверка и RU/EN на 440×727 и 1280×1800 прошли; вымышленный живой AI-разбор двуязычный, функция развёрнута, проверка безопасности без замечаний.

## Язык email-подтверждений (2026-12-24)
- [x] Передавать язык новой регистрации и кода почты; подтверждение записи брать из предпочтения получателя.
- [x] Перевести темы, тексты и кнопки всех шести писем аккаунта; гостевые письма сохранить на языке заявки.
- [x] 172 теста приложения и 23 проверки отрисовки/языка писем прошли; серверные функции проверены и развёрнуты, проверка безопасности чистая. Реальных писем и записей клиентов не создавал.

## Назначение безлимита по сумме (2026-12-24)
- [x] Убрать отдельную строку назначения безлимита; распознавать 1 490 € в обычной форме, сохраняя существующие абонементы.
- [x] Проверены 175 тестов, сборка и форма RU/EN на 440×796 и 1280×1800: 1 490 € активирует 30 дней без баланса, 1 030 € сохраняет пакет 12 занятий; реальные данные не менялись.

## Карточка тренера: эргономика вкладок (2026-12-24)
- [x] Убрать повторное действие замеров с «Главного», смягчить анкету и согласовать оформление всех семи вкладок только в карточке тренера.
- [x] RU/EN на 375 и 1280 px: все семь вкладок, подтверждения, без overflow и внешних запросов; 175 тестов, сборка OK.
