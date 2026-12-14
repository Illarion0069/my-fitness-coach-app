import { sendTemplateEmail } from './transactional-email-templates/send-email.ts'

// Client notifications: email when the client has a real address, otherwise
// Telegram until they add one. Trainer notifications stay in Telegram.
export const PHONE_ALIAS_DOMAIN = '@phone.fitness.local'

export function isRealEmail(email?: string | null): email is string {
  return !!email && /^\S+@\S+\.\S+$/.test(email) && !email.toLowerCase().endsWith(PHONE_ALIAS_DOMAIN)
}

/** Turns a Telegram HTML/Markdown message into plain lines for email. */
export function telegramToLines(msg: string): string[] {
  return msg
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/[*_`]/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
}

export interface ClientNotice {
  /** Telegram-formatted message; its first line becomes the email heading. */
  telegramText: string
  parseMode?: 'HTML' | 'Markdown'
  idempotencyKey: string
  lang?: 'ru' | 'en'
}

export async function notifyClient(
  admin: any,
  userId: string,
  notice: ClientNotice,
): Promise<'email' | 'telegram' | null> {
  const { data: profile } = await admin
    .from('profiles')
    .select('email, telegram_chat_id')
    .eq('user_id', userId)
    .maybeSingle()

  if (isRealEmail(profile?.email)) {
    const [heading, ...lines] = telegramToLines(notice.telegramText)
    try {
      const r = await sendTemplateEmail('client-notification', profile.email, {
        templateData: { heading, lines, lang: notice.lang ?? 'ru' },
        idempotencyKey: notice.idempotencyKey,
      })
      if (r.sent) return 'email'
      console.log('[notifyClient] email not sent:', r.reason)
    } catch (e) {
      console.error('[notifyClient] email failed:', e)
    }
  }

  const token = Deno.env.get('TELEGRAM_BOT_TOKEN')
  if (profile?.telegram_chat_id && token) {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: profile.telegram_chat_id, text: notice.telegramText, parse_mode: notice.parseMode ?? 'HTML' }),
    })
    if (res.ok) return 'telegram'
    console.error('[notifyClient] telegram failed:', res.status, await res.text())
  }
  return null
}
