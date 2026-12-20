// DRAFT legal texts. Every "TODO_OWNER" marker must be confirmed by the owner
// and reviewed by a lawyer before these pages are treated as final.
export type LegalLang = 'en' | 'ru';
export interface LegalSection { title: string; body: string[]; todo?: boolean }
export interface LegalDoc { title: string; sections: LegalSection[] }

const T = { en: '[NEEDS OWNER APPROVAL]', ru: '[ТРЕБУЕТ СОГЛАСОВАНИЯ ВЛАДЕЛЬЦА]' };
// Statements not yet confirmed against the live system or by a lawyer.
const V = { en: '[TO VERIFY]', ru: '[ТРЕБУЕТ ПРОВЕРКИ]' };
// Business terms below are preliminary: they apply only to packages bought after approval and notice.

// Master switch for the public legal pages. The texts below are still drafts:
// the owner has not approved the wording with their accountant and lawyer yet.
// While false, /privacy and /terms are not registered as routes (they show the
// 404 page) and the footer/settings links are not rendered. Flip to true once
// the wording is approved.
export const LEGAL_PAGES_PUBLIC = false;

export const privacy: Record<LegalLang, LegalDoc> = {
  en: {
    title: 'Privacy Policy',
    sections: [
      { title: '1. Who is responsible', todo: true, body: [
        'Service: Limassol Fitness (limassol-fitness.com), personal training by Illarion Ientin, Limassol, Cyprus.',
        `Data controller (legal name, address, registration number): ${T.en}`,
        `Privacy contact (email for data requests): ${T.en}. Until then you can reach us by phone/WhatsApp +357 95 144 819 or Telegram @Illarion_Ientin.`,
      ]},
      { title: '2. What data we process', body: [
        'Account: name, email, phone number, password (stored only as a hash), Google sign-in identifier if you use Google.',
        'Bookings and packages: session dates and times, package type, sessions used and remaining, amounts paid, cancellation history.',
        'Health and fitness data (special category): health assessment answers, height, weight, birth date, gender, body measurements, nutrition diary, food photos, voice notes for food entries, calorie and nutrition goals, achievements.',
        'Messages and notifications: your confirmed email and notification content; a legacy Telegram chat identifier may remain for accounts that connected it earlier. Automated client notifications use email; trainer alerts use Telegram.',
        'Technical data: device type, pages viewed, clicks inside the app, referrer, error reports, a random browser identifier.',
        'Guests who book without an account: name and phone number.',
      ]},
      { title: '3. Why we process it and legal basis', todo: true, body: [
        'To provide training, bookings, package accounting and the client dashboard.',
        'To analyse your nutrition and give recommendations (including automated AI analysis of food photos, text and voice).',
        'To send reminders and session notifications.',
        'To measure website visits and advertising results (Google Analytics, Google Ads) — only according to your cookie choice where consent is required.',
        `Legal basis for each purpose (GDPR Art. 6) and condition for special-category data (GDPR Art. 9, e.g. explicit consent), with reference to Cyprus Law 125(I)/2018: ${T.en}`,
        'Not every food photo is automatically health data; whether a given item is special-category data depends on context and is subject to legal review.',
        `A separate explicit consent for special-category data and for AI analysis may be required where applicable. No such consent mechanism exists in the app yet: ${T.en}`,
        'We do not use health, fitness or nutrition data for advertising or sell it.',
      ]},
      { title: '4. Who receives data', todo: true, body: [
        `Your trainer sees your profile, bookings, packages, measurements, nutrition diary and photos. ${V.en}`,
        'Hosting and database: Lovable Cloud (infrastructure provider).',
        `AI processing via the Lovable AI Gateway: food photos, food descriptions and voice recordings may be sent to Google (Gemini models) and OpenAI (speech-to-text) to produce the nutrition analysis. Your first name and nutrition goal may be included to personalise the text. ${V.en}`,
        'Telegram (Telegram Messenger): trainer alert texts, including daily nutrition summaries sent to the trainer. Clients do not receive automated Telegram notifications.',
        `Google (Analytics, Ads): visit and booking-conversion events according to your cookie choice. ${V.en}`,
        'Revolut: if you pay via the Revolut link, Revolut processes the payment under its own policy.',
        `Data processing agreements and transfers outside the EU/EEA (safeguards such as Standard Contractual Clauses): ${T.en}`,
      ]},
      { title: '5. How long we keep data', todo: true, body: [
        `Retention periods for account, health, photos, messages and financial records: ${T.en}`,
        `Password-reset codes are deleted after 7 days and reset attempt logs after 30 days. ${V.en}`,
        `Backup retention period (backups may keep deleted data for a limited time): ${T.en}`,
      ]},
      { title: '6. Your rights', body: [
        'Under GDPR (Art. 15–22) you may request access, correction, deletion, restriction, portability, object to processing, and withdraw consent at any time without affecting earlier processing.',
        'You may also object to decisions based solely on automated processing. AI nutrition scores are recommendations only; your trainer can review and override them.',
        'You have the right to lodge a complaint with a supervisory authority, in Cyprus: the Commissioner for Personal Data Protection (dataprotection.gov.cy).',
      ]},
      { title: '7. Account deletion', todo: true, body: [
        'Planned: you will be able to start account deletion yourself inside the app. This option is not available yet.',
        'A confirmed deletion request will be processed within 7 days. This is a maximum processing time, not a mandatory waiting period; you will be able to cancel the request until the irreversible stage.',
        `If a later deletion date can be chosen, an immediate deletion option will also be offered: ${T.en}`,
        `What is kept (e.g. financial records required by law), and what happens to remaining paid sessions and future bookings: ${T.en}`,
        'Until the in-app option is available, contact the trainer to request deletion.',
      ]},
      { title: '8. Security', body: [
        'Access to client data is restricted per user and per trainer.',
        `Progress photos are stored privately and opened only through temporary links. Storage and access rules for food photos and profile pictures: ${V.en}`,
      ]},
      { title: '9. Minors', todo: true, body: [
        'Persons under 18 may use the services only with prior permission from a parent or legal guardian.',
        'Parental permission to train is not the same as consent to data processing under GDPR (Art. 8 applies to online services offered to children).',
        `Minimum age, how permission is verified and how consent to data processing is obtained are not yet decided or implemented: ${T.en}`,
      ]},
      { title: '10. Changes', body: [ 'We will publish updates on this page with a new date.', `Effective date: ${T.en}` ]},
    ],
  },
  ru: {
    title: 'Политика конфиденциальности',
    sections: [
      { title: '1. Кто отвечает за данные', todo: true, body: [
        'Сервис: Limassol Fitness (limassol-fitness.com), персональные тренировки Иллариона Иентина, Лимассол, Кипр.',
        `Контролёр данных (юр. наименование, адрес, регистрационный номер): ${T.ru}`,
        `Контакт по вопросам данных (email): ${T.ru}. Пока можно связаться по телефону/WhatsApp +357 95 144 819 или через Telegram @Illarion_Ientin.`,
      ]},
      { title: '2. Какие данные мы обрабатываем', body: [
        'Аккаунт: имя, email, телефон, пароль (хранится только в виде хеша), идентификатор Google при входе через Google.',
        'Записи и пакеты: даты и время занятий, тип пакета, использованные и оставшиеся занятия, суммы оплат, история отмен.',
        'Данные о здоровье и фитнесе (особая категория): ответы анкеты, рост, вес, дата рождения, пол, замеры тела, дневник питания, фото еды, голосовые записи еды, цели по калориям, достижения.',
        'Сообщения и уведомления: подтверждённый email и тексты уведомлений; у старых аккаунтов может храниться ранее подключённый идентификатор Telegram. Автоматические уведомления клиентам отправляются по почте, тренеру — в Telegram.',
        'Технические данные: тип устройства, просмотренные страницы, нажатия в приложении, источник перехода, отчёты об ошибках, случайный идентификатор браузера.',
        'Гости, записавшиеся без аккаунта: имя и телефон.',
      ]},
      { title: '3. Цели и правовые основания', todo: true, body: [
        'Проведение тренировок, запись, учёт пакетов и личный кабинет.',
        'Анализ питания и рекомендации (включая автоматический AI-анализ фото, текста и голоса).',
        'Напоминания и уведомления о занятиях.',
        'Статистика посещений и измерение рекламы (Google Analytics, Google Ads) — только согласно вашему выбору cookies там, где требуется согласие.',
        `Правовое основание для каждой цели (GDPR ст. 6) и условие для данных особых категорий (GDPR ст. 9, например явное согласие), с учётом закона Кипра 125(I)/2018: ${T.ru}`,
        'Не каждое фото еды автоматически является данными о здоровье; отнесение к особой категории зависит от контекста и требует юридической проверки.',
        `Отдельное явное согласие на данные особых категорий и на AI-анализ может потребоваться там, где это применимо. Механизма такого согласия в приложении пока нет: ${T.ru}`,
        'Мы не используем данные о здоровье, фитнесе и питании для рекламы и не продаём их.',
      ]},
      { title: '4. Кто получает данные', todo: true, body: [
        `Ваш тренер видит профиль, записи, пакеты, замеры, дневник питания и фото. ${V.ru}`,
        'Хостинг и база данных: Lovable Cloud (поставщик инфраструктуры).',
        `AI-обработка через Lovable AI Gateway: фото еды, описания и голосовые записи могут передаваться Google (модели Gemini) и OpenAI (распознавание речи) для анализа питания. Для персонализации может передаваться ваше имя и цель питания. ${V.ru}`,
        'Telegram: тексты служебных уведомлений тренера, включая ежедневные сводки питания. Клиенты не получают автоматические уведомления в Telegram.',
        `Google (Analytics, Ads): события посещений и записи согласно выбору cookies. ${V.ru}`,
        'Revolut: при оплате по ссылке Revolut обрабатывает платёж по своей политике.',
        `Договоры обработки данных и передача за пределы ЕС/ЕЭЗ (гарантии, например стандартные договорные условия): ${T.ru}`,
      ]},
      { title: '5. Сроки хранения', todo: true, body: [
        `Сроки хранения аккаунта, данных о здоровье, фото, сообщений и финансовых записей: ${T.ru}`,
        `Коды сброса пароля удаляются через 7 дней, журнал попыток — через 30 дней. ${V.ru}`,
        `Срок хранения резервных копий (в них удалённые данные могут сохраняться ограниченное время): ${T.ru}`,
      ]},
      { title: '6. Ваши права', body: [
        'По GDPR (ст. 15–22) вы можете запросить доступ, исправление, удаление, ограничение, перенос данных, возразить против обработки и отозвать согласие в любой момент без влияния на прежнюю обработку.',
        'Вы можете возразить против решений, основанных только на автоматической обработке. AI-оценки питания — только рекомендации; тренер может их проверить и изменить.',
        'Вы вправе подать жалобу в надзорный орган, на Кипре — Комиссару по защите персональных данных (dataprotection.gov.cy).',
      ]},
      { title: '7. Удаление аккаунта', todo: true, body: [
        'Планируется: вы сможете сами начать удаление аккаунта в приложении. Сейчас эта функция ещё недоступна.',
        'Подтверждённый запрос на удаление будет обработан в течение 7 дней. Это максимальный срок обработки, а не обязательное ожидание; запрос можно будет отменить до необратимого этапа.',
        `Если можно будет выбрать более позднюю дату удаления, будет также доступен вариант немедленного удаления: ${T.ru}`,
        `Что сохраняется (например, финансовые записи по закону) и что происходит с оплаченными остатками и будущими записями: ${T.ru}`,
        'Пока в приложении нет функции удаления, напишите тренеру с запросом.',
      ]},
      { title: '8. Безопасность', body: [
        'Доступ к данным ограничен для каждого клиента и тренера.',
        `Фото прогресса хранятся закрыто и открываются только по временным ссылкам. Правила хранения и доступа к фото еды и аватарам: ${V.ru}`,
      ]},
      { title: '9. Несовершеннолетние', todo: true, body: [
        'Лица младше 18 лет могут пользоваться услугами только с предварительного разрешения родителя или законного представителя.',
        'Разрешение родителя на тренировки не равно согласию на обработку данных по GDPR (для онлайн-сервисов детям применяется ст. 8).',
        `Минимальный возраст, проверка разрешения и получение согласия на обработку данных пока не согласованы и не реализованы: ${T.ru}`,
      ]},
      { title: '10. Изменения', body: [ 'Обновления публикуются на этой странице с новой датой.', `Дата вступления в силу: ${T.ru}` ]},
    ],
  },
};

export const terms: Record<LegalLang, LegalDoc> = {
  en: {
    title: 'Terms & Conditions',
    sections: [
      { title: '1. Service provider', todo: true, body: [ 'Limassol Fitness — personal training in Limassol, Cyprus, by Illarion Ientin.', `Legal name, address, registration and contact email: ${T.en}` ]},
      { title: '2. Services', body: [
        'In-person personal training sessions, consultations and session packages, plus a client dashboard with booking, nutrition diary, body measurements and AI nutrition recommendations.',
        'Current prices are shown on the Pricing section of the website. Gym access is paid separately.',
      ]},
      { title: '3. Booking', body: [
        'Sessions are held Monday to Friday, all times in Cyprus time (Asia/Nicosia). One session per client per day unless agreed directly with the trainer.',
        'Guests can book with name and phone; registered clients book from the dashboard.',
      ]},
      { title: '4. Payment', todo: true, body: [
        `Payment for in-person sessions is made via Revolut or on the spot after the session, as shown in the booking flow. The app does not process card payments. ${V.en}`,
        'Preliminary terms below apply only to packages bought after they are approved and announced; packages bought earlier keep their original terms.',
        'Validity is counted from activation of the package: 8-session package — 1 calendar month; 12-session package — 1 calendar month; 20-session package — 3 calendar months.',
        `Validity of other package types: ${T.en}`,
        'These rules will apply only after legal review, implementation in the app and notice to clients. They are not active yet; existing packages keep their original terms (no retroactive effect).',
        'Refund requests are considered individually. This does not limit your mandatory consumer rights.',
      ]},
      { title: '5. Cancellation and freezing', todo: true, body: [
        'Free cancellation no later than 24 hours before the session starts. A later cancellation is deducted from the package.',
        'Each of these packages can be frozen for up to 14 calendar days in total per package. The end date is extended by the number of days actually frozen. Freezing is not available in the app yet.',
        'Unlimited Personal Training membership (1,490 €): valid for 30 calendar days from the day the trainer activates it and ends automatically. It gives unlimited individual personal training sessions within the trainer\'s available schedule, has no session balance, is renewed only manually (no automatic charges) and cannot be frozen or extended. Cancellations, late cancellations and missed sessions carry no penalty and do not change the membership period.',
        'If the trainer cancels a session, it is not deducted from the package.',
        `Illness, no-show, and what happens to future bookings and remaining sessions when an account is deleted: ${T.en}`,
      ]},
      { title: '5a. Consumer rights', todo: true, body: [
        'Nothing in these terms limits rights you have under mandatory consumer law, including Directive 2011/83/EU as applied in Cyprus.',
        'For services bought at a distance (for example online or by messenger), a 14-day right of withdrawal may apply, with legal exceptions. If you asked for the service to start during that period, you may owe a proportionate amount for the service already provided, where the law allows.',
        `Withdrawal period, process, model withdrawal form and applicable exceptions require legal review: ${T.en}`,
      ]},
      { title: '6. Health', todo: true, body: [
        'Tell the trainer about injuries, conditions and medication before training. Nutrition recommendations in the app, including AI analysis, are general guidance and not medical advice.',
        `Liability limits: ${T.en}`,
      ]},
      { title: '7. Account', body: [ 'Keep your login private. You can sign out at any time. See the Privacy Policy for how data is handled and deleted.' ]},
      { title: '8. Governing law and changes', todo: true, body: [ `Governing law (proposed: Cyprus, without removing mandatory protections of your country of residence), disputes and effective date: ${T.en}`, 'Changes apply only after approval and notice to clients.' ]},
    ],
  },
  ru: {
    title: 'Условия использования',
    sections: [
      { title: '1. Исполнитель', todo: true, body: [ 'Limassol Fitness — персональные тренировки в Лимассоле, Кипр, тренер Илларион Иентин.', `Юр. наименование, адрес, регистрация и email: ${T.ru}` ]},
      { title: '2. Услуги', body: [
        'Очные персональные тренировки, консультации и пакеты занятий, а также личный кабинет с записью, дневником питания, замерами и AI-рекомендациями по питанию.',
        'Актуальные цены указаны в разделе «Цены» на сайте. Доступ в зал оплачивается отдельно.',
      ]},
      { title: '3. Запись', body: [
        'Занятия проходят с понедельника по пятницу, время — кипрское (Asia/Nicosia). Одно занятие в день на клиента, если иное не согласовано с тренером.',
        'Гости записываются по имени и телефону; клиенты — из личного кабинета.',
      ]},
      { title: '4. Оплата', todo: true, body: [
        `Оплата очных занятий — через Revolut или на месте после тренировки, как указано при записи. Приложение не принимает оплату картой. ${V.ru}`,
        'Предварительные условия ниже применяются только к пакетам, купленным после их утверждения и уведомления; ранее купленные пакеты сохраняют прежние условия.',
        'Срок действия отсчитывается с момента активации пакета: абонемент на 8 занятий — 1 календарный месяц; на 12 занятий — 1 календарный месяц; на 20 занятий — 3 календарных месяца.',
        `Срок действия других типов пакетов: ${T.ru}`,
        'Эти правила начнут применяться только после юридической проверки, реализации в приложении и уведомления клиентов. Сейчас они не действуют; существующие пакеты сохраняют исходные условия (без обратной силы).',
        'Запросы на возврат рассматриваются индивидуально. Это не ограничивает ваши обязательные права потребителя.',
      ]},
      { title: '5. Отмена и заморозка', todo: true, body: [
        'Бесплатная отмена — не позднее чем за 24 часа до начала занятия. При более поздней отмене занятие списывается с пакета.',
        'Каждый из этих абонементов можно заморозить суммарно до 14 календарных дней на каждый пакет. Срок окончания продлевается на число фактически замороженных дней. Заморозка в приложении пока недоступна.',
        'Безлимитный абонемент Unlimited Personal Training (1 490 €): действует 30 календарных дней со дня активации тренером и заканчивается автоматически. Даёт неограниченное число индивидуальных персональных тренировок в пределах свободного расписания тренера, не имеет остатка занятий, продлевается только вручную (без автосписаний), не замораживается и не продлевается. Отмена, поздняя отмена и пропуск занятия не штрафуются и не меняют срок абонемента.',
        'При отмене занятия тренером занятие не списывается с пакета.',
        `Болезнь, неявка, а также судьба будущих записей и остатков при удалении аккаунта: ${T.ru}`,
      ]},
      { title: '5a. Права потребителя', todo: true, body: [
        'Ничто в этих условиях не ограничивает ваши права по обязательному законодательству о защите потребителей, включая Директиву 2011/83/EU в применении на Кипре.',
        'При дистанционной покупке услуг (например, онлайн или через мессенджер) может действовать 14-дневное право отказа с установленными законом исключениями. Если вы попросили начать услугу в этот период, может взиматься пропорциональная стоимость уже оказанной услуги, где это допускает закон.',
        `Срок отказа, порядок, типовая форма отказа и применимые исключения требуют юридической проверки: ${T.ru}`,
      ]},
      { title: '6. Здоровье', todo: true, body: [
        'Сообщите тренеру о травмах, заболеваниях и лекарствах до тренировки. Рекомендации по питанию в приложении, включая AI-анализ, носят общий характер и не являются медицинской консультацией.',
        `Ограничение ответственности: ${T.ru}`,
      ]},
      { title: '7. Аккаунт', body: [ 'Не передавайте данные для входа. Выйти можно в любой момент. Обработка и удаление данных описаны в Политике конфиденциальности.' ]},
      { title: '8. Право и изменения', todo: true, body: [ `Применимое право (предлагается: Кипр, без лишения обязательной защиты страны проживания), споры и дата вступления в силу: ${T.ru}`, 'Изменения применяются только после утверждения и уведомления клиентов.' ]},
    ],
  },
};
