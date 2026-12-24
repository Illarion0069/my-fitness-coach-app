export type EmailLang = 'ru' | 'en';
/** Recipient preference wins over the caller (who may be the trainer). */
export function emailLanguage(preference: unknown, fallback: unknown = 'en'): EmailLang {
  return preference === 'ru' || preference === 'en' ? preference : fallback === 'ru' ? 'ru' : 'en';
}

export function bookingConfirmation(date: string, time: string, unlimited: boolean, lang: EmailLang): string {
  const en = lang === 'en';
  const day = new Date(`${date}T12:00:00Z`).toLocaleDateString(en ? 'en-GB' : 'ru-RU', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
  });
  return [
    en ? 'Booking confirmed!' : 'Запись подтверждена!',
    `${day} ${en ? 'at' : 'в'} ${time.slice(0, 5)} (${en ? 'Limassol time' : 'время Лимассола'})`,
    en ? 'See you at your workout!' : 'Жду тебя на тренировке!',
    unlimited
      ? (en ? 'Your unlimited membership lets you cancel any time before the session starts, without penalties or session deductions.' : 'У тебя безлимитный абонемент: отменить запись можно в любой момент до начала, без штрафов и списаний.')
      : (en ? 'If you need to cancel, do so at least 24 hours in advance in your account.' : 'Если нужно отменить — сделай это минимум за 24 часа в личном кабинете.'),
  ].join('\n\n');
}

export const authEmailCopy = {
  signup: {
    ru: { subject: 'Подтвердите почту — Limassol Fitness', heading: 'Подтвердите почту', intro: 'Введите этот код на сайте, чтобы завершить регистрацию:', button: 'Подтвердить почту', footer: 'Если вы не создавали аккаунт, просто проигнорируйте письмо.' },
    en: { subject: 'Confirm your email — Limassol Fitness', heading: 'Confirm your email', intro: 'Enter this code on the website to finish signing up:', button: 'Verify email', footer: 'If you did not create an account, you can safely ignore this email.' },
  },
  invite: {
    ru: { subject: 'Приглашение — Limassol Fitness', heading: 'Вас пригласили', intro: 'Вас пригласили в Limassol Fitness. Нажмите кнопку ниже, чтобы принять приглашение и создать аккаунт.', button: 'Принять приглашение', footer: 'Если вы не ожидали приглашение, просто проигнорируйте письмо.' },
    en: { subject: 'You have been invited — Limassol Fitness', heading: 'You have been invited', intro: 'You have been invited to Limassol Fitness. Click below to accept the invitation and create your account.', button: 'Accept invitation', footer: 'If you were not expecting this invitation, you can safely ignore this email.' },
  },
  magiclink: {
    ru: { subject: 'Ссылка для входа — Limassol Fitness', heading: 'Ваша ссылка для входа', intro: 'Нажмите кнопку ниже, чтобы войти в Limassol Fitness. Ссылка действует ограниченное время.', button: 'Войти', footer: 'Если вы не запрашивали ссылку, просто проигнорируйте письмо.' },
    en: { subject: 'Your login link — Limassol Fitness', heading: 'Your login link', intro: 'Click below to log in to Limassol Fitness. This link will expire shortly.', button: 'Log in', footer: 'If you did not request this link, you can safely ignore this email.' },
  },
  recovery: {
    ru: { subject: 'Восстановление пароля — Limassol Fitness', heading: 'Восстановите пароль', intro: 'Мы получили запрос на восстановление пароля в Limassol Fitness. Нажмите кнопку ниже, чтобы выбрать новый пароль.', button: 'Изменить пароль', footer: 'Если вы не запрашивали восстановление, просто проигнорируйте письмо. Пароль не изменится.' },
    en: { subject: 'Reset your password — Limassol Fitness', heading: 'Reset your password', intro: 'We received a request to reset your password for Limassol Fitness. Click below to choose a new password.', button: 'Reset password', footer: 'If you did not request a password reset, you can safely ignore this email. Your password will not be changed.' },
  },
  email_change: {
    ru: { subject: 'Подтвердите новую почту — Limassol Fitness', heading: 'Подтвердите изменение почты', intro: 'Нажмите кнопку ниже, чтобы подтвердить изменение почты:', button: 'Подтвердить изменение', footer: 'Если вы не запрашивали изменение, защитите свой аккаунт.' },
    en: { subject: 'Confirm your new email — Limassol Fitness', heading: 'Confirm your email change', intro: 'Click below to confirm this email change:', button: 'Confirm email change', footer: 'If you did not request this change, please secure your account.' },
  },
  reauthentication: {
    ru: { subject: 'Код подтверждения — Limassol Fitness', heading: 'Подтвердите личность', intro: 'Используйте этот код для подтверждения личности:', button: '', footer: 'Код действует ограниченное время. Если вы его не запрашивали, просто проигнорируйте письмо.' },
    en: { subject: 'Your verification code — Limassol Fitness', heading: 'Confirm your identity', intro: 'Use this code to confirm your identity:', button: '', footer: 'This code will expire shortly. If you did not request it, you can safely ignore this email.' },
  },
} as const;

export const verificationEmailCopy = {
  ru: { subject: 'Код подтверждения почты — Limassol Fitness', heading: 'Подтвердите почту', instruction: 'Введите этот код в личном кабинете. Он действует 15 минут.', footer: 'Если вы не запрашивали код, просто проигнорируйте письмо.' },
  en: { subject: 'Email verification code — Limassol Fitness', heading: 'Confirm your email', instruction: 'Enter this code in your account. It is valid for 15 minutes.', footer: 'If you did not request this code, you can safely ignore this email.' },
} as const;
