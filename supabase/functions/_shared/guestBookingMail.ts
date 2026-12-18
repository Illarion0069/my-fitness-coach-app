// Letters to a guest who booked without an account: one when the request is
// received, one when the trainer confirms or declines it. Pure, so the rules
// (who gets a letter, what it promises, where the payment link goes) are tested.

export const GUEST_PAYMENT_URL = 'https://revolut.me/illarion'
export const GUEST_REBOOK_URL = 'https://limassol-fitness.com/?book=1'

export type GuestMailEvent = 'received' | 'confirmed' | 'declined'
export type GuestLang = 'ru' | 'en'

export interface GuestBookingForMail {
  guest_name: string
  session_date: string
  session_time: string | null
  /** "consultation" (50 EUR) or "session" (100 EUR). */
  kind: 'consultation' | 'session'
}

export interface GuestMail {
  subject: string
  heading: string
  lines: string[]
  action: { url: string; label: string }
  lang: GuestLang
}

export function normalizeGuestEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const email = value.trim().toLowerCase()
  if (!email || email.length > 254) return null
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null
  if (email.endsWith('@phone.fitness.local')) return null
  return email
}

export function guestLang(value: unknown): GuestLang {
  return value === 'en' ? 'en' : 'ru'
}

/** The stored note starts with the service label chosen at booking. */
export function guestKindFromNotes(notes?: string | null): 'consultation' | 'session' {
  return notes && /100/.test(notes) ? 'session' : 'consultation'
}

/** Only a request still waiting for the trainer can be confirmed or declined. */
export function nextGuestStatus(current: string, decision: unknown): 'confirmed' | 'rejected' | null {
  if (current !== 'pending') return null
  if (decision === 'confirm') return 'confirmed'
  if (decision === 'reject') return 'rejected'
  return null
}

const PRICE = { consultation: 50, session: 100 } as const

function whenLine(b: GuestBookingForMail, lang: GuestLang): string {
  const date = new Date(`${b.session_date}T12:00:00Z`).toLocaleDateString(
    lang === 'en' ? 'en-GB' : 'ru-RU',
    { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' },
  )
  const time = (b.session_time || '').slice(0, 5)
  return lang === 'en'
    ? `${date} at ${time} (Limassol time)`
    : `${date} в ${time} (время Лимассола)`
}

export function buildGuestMail(event: GuestMailEvent, b: GuestBookingForMail, lang: GuestLang): GuestMail {
  const en = lang === 'en'
  const price = PRICE[b.kind]
  const name = b.guest_name.trim()
  const hello = en ? `Hello, ${name}!` : `Здравствуйте, ${name}!`
  const service = b.kind === 'session'
    ? (en ? `Training session, 1 hour — ${price}€` : `Тренировка, 1 час — ${price}€`)
    : (en ? `Intro consultation, 1 hour — ${price}€` : `Знакомство-консультация, 1 час — ${price}€`)
  const when = whenLine(b, lang)
  const pay = { url: GUEST_PAYMENT_URL, label: en ? `Pay ${price}€ via Revolut` : `Оплатить ${price}€ через Revolut` }
  const payLine = en
    ? 'You can pay in advance with the button below, or on the spot after the session — Revolut or cash.'
    : 'Оплатить можно заранее по кнопке ниже или на месте после занятия — через Revolut или наличными.'

  if (event === 'received') {
    const heading = en ? 'We received your booking request' : 'Заявка на занятие получена'
    return {
      subject: heading, heading, lang, action: pay,
      lines: [
        hello, service, when,
        en
          ? 'The time is held for you. The trainer will confirm the booking — you will get a separate email.'
          : 'Время за вами придержано. Тренер подтвердит запись — вы получите отдельное письмо.',
        payLine,
      ],
    }
  }
  if (event === 'confirmed') {
    const heading = en ? 'Your booking is confirmed' : 'Запись подтверждена'
    return {
      subject: heading, heading, lang, action: pay,
      lines: [hello, service, when, en ? 'The trainer confirmed your booking. See you at the gym!' : 'Тренер подтвердил вашу запись. До встречи в зале!', payLine],
    }
  }
  const heading = en ? 'Your booking was not confirmed' : 'Запись не подтверждена'
  return {
    subject: heading, heading, lang,
    action: { url: GUEST_REBOOK_URL, label: en ? 'Choose another time' : 'Выбрать другое время' },
    lines: [
      hello, service, when,
      en
        ? 'Unfortunately the trainer cannot take you at this time, so the booking is cancelled. Please choose another time.'
        : 'К сожалению, тренер не сможет принять вас в это время, запись отменена. Пожалуйста, выберите другое время.',
      en
        ? 'If you have already paid, the trainer will contact you about the payment.'
        : 'Если вы уже оплатили, тренер свяжется с вами по поводу оплаты.',
    ],
  }
}
