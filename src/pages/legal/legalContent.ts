// DRAFT legal texts. Every "TODO_OWNER" marker must be confirmed by the owner
// and reviewed by a lawyer before these pages are treated as final.
export type LegalLang = 'en' | 'ru';
export interface LegalSection { title: string; body: string[]; todo?: boolean }
export interface LegalDoc { title: string; sections: LegalSection[] }

const T = { en: '[NEEDS OWNER APPROVAL]', ru: '[ТРЕБУЕТ СОГЛАСОВАНИЯ ВЛАДЕЛЬЦА]' };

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
        'Messages and notifications: Telegram chat identifier if you connect Telegram, notifications sent to you and to the trainer.',
        'Technical data: device type, pages viewed, clicks inside the app, referrer, error reports, a random browser identifier.',
        'Guests who book without an account: name and phone number.',
      ]},
      { title: '3. Why we process it and legal basis', todo: true, body: [
        'To provide training, bookings, package accounting and the client dashboard.',
        'To analyse your nutrition and give recommendations (including automated AI analysis of food photos, text and voice).',
        'To send reminders and session notifications.',
        'To measure website visits and advertising results (Google Analytics, Google Ads) — only according to your cookie choice where consent is required.',
        `Legal basis for each purpose (GDPR Art. 6) and condition for health data (GDPR Art. 9, e.g. explicit consent): ${T.en}`,
        'We do not use health, fitness or nutrition data for advertising or sell it.',
      ]},
      { title: '4. Who receives data', todo: true, body: [
        'Your trainer sees your profile, bookings, packages, measurements, nutrition diary and photos.',
        'Hosting and database: Lovable Cloud (infrastructure provider).',
        'AI processing via the Lovable AI Gateway: food photos, food descriptions and voice recordings may be sent to Google (Gemini models) and OpenAI (speech-to-text) to produce the nutrition analysis. Your first name and nutrition goal may be included to personalise the text.',
        'Telegram (Telegram Messenger): notification texts, including daily nutrition summaries sent to the trainer.',
        'Google (Analytics, Ads): visit and booking-conversion events according to your cookie choice.',
        'Revolut: if you pay via the Revolut link, Revolut processes the payment under its own policy.',
        `Data processing agreements and transfers outside the EU/EEA (safeguards such as Standard Contractual Clauses): ${T.en}`,
      ]},
      { title: '5. How long we keep data', todo: true, body: [
        `Retention periods for account, health, photos, messages and financial records: ${T.en}`,
        'Password-reset codes are deleted after 7 days and reset attempt logs after 30 days.',
      ]},
      { title: '6. Your rights', body: [
        'Under GDPR (Art. 15–22) you may request access, correction, deletion, restriction, portability, object to processing, and withdraw consent at any time without affecting earlier processing.',
        'You may also object to decisions based solely on automated processing. AI nutrition scores are recommendations only; your trainer can review and override them.',
        'You have the right to lodge a complaint with a supervisory authority, in Cyprus: the Commissioner for Personal Data Protection (dataprotection.gov.cy).',
      ]},
      { title: '7. Account deletion', todo: true, body: [
        `How to delete your account and what is kept (e.g. financial records required by law): ${T.en}`,
        'Until an in-app option is available, contact the trainer to request deletion.',
      ]},
      { title: '8. Security', body: [
        'Access to client data is restricted per user and per trainer. Food and progress photos are stored privately and opened only through temporary links.',
      ]},
      { title: '9. Children', todo: true, body: [ `Minimum age: ${T.en}` ]},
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
        'Сообщения и уведомления: идентификатор чата Telegram, если вы его подключили; уведомления вам и тренеру.',
        'Технические данные: тип устройства, просмотренные страницы, нажатия в приложении, источник перехода, отчёты об ошибках, случайный идентификатор браузера.',
        'Гости, записавшиеся без аккаунта: имя и телефон.',
      ]},
      { title: '3. Цели и правовые основания', todo: true, body: [
        'Проведение тренировок, запись, учёт пакетов и личный кабинет.',
        'Анализ питания и рекомендации (включая автоматический AI-анализ фото, текста и голоса).',
        'Напоминания и уведомления о занятиях.',
        'Статистика посещений и измерение рекламы (Google Analytics, Google Ads) — только согласно вашему выбору cookies там, где требуется согласие.',
        `Правовое основание для каждой цели (GDPR ст. 6) и условие для данных о здоровье (GDPR ст. 9, например явное согласие): ${T.ru}`,
        'Мы не используем данные о здоровье, фитнесе и питании для рекламы и не продаём их.',
      ]},
      { title: '4. Кто получает данные', todo: true, body: [
        'Ваш тренер видит профиль, записи, пакеты, замеры, дневник питания и фото.',
        'Хостинг и база данных: Lovable Cloud (поставщик инфраструктуры).',
        'AI-обработка через Lovable AI Gateway: фото еды, описания и голосовые записи могут передаваться Google (модели Gemini) и OpenAI (распознавание речи) для анализа питания. Для персонализации может передаваться ваше имя и цель питания.',
        'Telegram: тексты уведомлений, включая ежедневные сводки питания для тренера.',
        'Google (Analytics, Ads): события посещений и записи согласно выбору cookies.',
        'Revolut: при оплате по ссылке Revolut обрабатывает платёж по своей политике.',
        `Договоры обработки данных и передача за пределы ЕС/ЕЭЗ (гарантии, например стандартные договорные условия): ${T.ru}`,
      ]},
      { title: '5. Сроки хранения', todo: true, body: [
        `Сроки хранения аккаунта, данных о здоровье, фото, сообщений и финансовых записей: ${T.ru}`,
        'Коды сброса пароля удаляются через 7 дней, журнал попыток — через 30 дней.',
      ]},
      { title: '6. Ваши права', body: [
        'По GDPR (ст. 15–22) вы можете запросить доступ, исправление, удаление, ограничение, перенос данных, возразить против обработки и отозвать согласие в любой момент без влияния на прежнюю обработку.',
        'Вы можете возразить против решений, основанных только на автоматической обработке. AI-оценки питания — только рекомендации; тренер может их проверить и изменить.',
        'Вы вправе подать жалобу в надзорный орган, на Кипре — Комиссару по защите персональных данных (dataprotection.gov.cy).',
      ]},
      { title: '7. Удаление аккаунта', todo: true, body: [
        `Как удалить аккаунт и что сохраняется (например, финансовые записи по закону): ${T.ru}`,
        'Пока в приложении нет кнопки удаления, напишите тренеру с запросом.',
      ]},
      { title: '8. Безопасность', body: [
        'Доступ к данным ограничен для каждого клиента и тренера. Фото еды и прогресса хранятся закрыто и открываются только по временным ссылкам.',
      ]},
      { title: '9. Дети', todo: true, body: [ `Минимальный возраст: ${T.ru}` ]},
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
        'Payment for in-person sessions is made via Revolut or on the spot after the session, as shown in the booking flow. The app does not process card payments.',
        `Package validity, refunds and consumer rights: ${T.en}`,
      ]},
      { title: '5. Cancellation', todo: true, body: [
        'Free cancellation up to 24 hours before a session. Later cancellations are deducted from the package.',
        `Package freezing, trainer cancellations and illness: ${T.en}`,
      ]},
      { title: '6. Health', todo: true, body: [
        'Tell the trainer about injuries, conditions and medication before training. Nutrition recommendations in the app, including AI analysis, are general guidance and not medical advice.',
        `Liability limits: ${T.en}`,
      ]},
      { title: '7. Account', body: [ 'Keep your login private. You can sign out at any time. See the Privacy Policy for how data is handled and deleted.' ]},
      { title: '8. Governing law and changes', todo: true, body: [ `Governing law, disputes and effective date: ${T.en}` ]},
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
        'Оплата очных занятий — через Revolut или на месте после тренировки, как указано при записи. Приложение не принимает оплату картой.',
        `Срок действия пакетов, возвраты и права потребителя: ${T.ru}`,
      ]},
      { title: '5. Отмена', todo: true, body: [
        'Бесплатная отмена не позднее чем за 24 часа до занятия. При более поздней отмене занятие списывается с пакета.',
        `Заморозка пакета, отмена тренером, болезнь: ${T.ru}`,
      ]},
      { title: '6. Здоровье', todo: true, body: [
        'Сообщите тренеру о травмах, заболеваниях и лекарствах до тренировки. Рекомендации по питанию в приложении, включая AI-анализ, носят общий характер и не являются медицинской консультацией.',
        `Ограничение ответственности: ${T.ru}`,
      ]},
      { title: '7. Аккаунт', body: [ 'Не передавайте данные для входа. Выйти можно в любой момент. Обработка и удаление данных описаны в Политике конфиденциальности.' ]},
      { title: '8. Право и изменения', todo: true, body: [ `Применимое право, споры и дата вступления в силу: ${T.ru}` ]},
    ],
  },
};
