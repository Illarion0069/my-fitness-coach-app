import { emailLanguage } from './emailLanguage.ts'
import { sendTemplateEmail } from './transactional-email-templates/send-email.ts'

// Automated client notifications use confirmed email only. Telegram is reserved
// for the trainer; legacy client telegram_chat_id values are never a fallback.
export const PHONE_ALIAS_DOMAIN = '@phone.fitness.local'

export function isRealEmail(email?: string | null): email is string {
  return !!email && /^\S+@\S+\.\S+$/.test(email) && !email.toLowerCase().endsWith(PHONE_ALIAS_DOMAIN)
}

/** Turns legacy HTML/Markdown notification text into plain lines for email. */
export function notificationToLines(msg: string): string[] {
  return msg
    .replace(/<a\b[^>]*href=["']([^"']+)["'][^>]*>(.*?)<\/a>/gi, (_match, href, label) => `${label}: ${href}`)
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/[*_`]/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
}

export interface ClientNotice {
  /** Notification text; its first line becomes the email heading. */
  message: string
  messages?: { ru: string; en: string }
  idempotencyKey: string
  lang?: 'ru' | 'en'
}

export async function notifyClient(
  admin: any,
  userId: string,
  notice: ClientNotice,
  sendEmail: typeof sendTemplateEmail = sendTemplateEmail,
): Promise<'email' | null> {
  const { data: profile } = await admin
    .from('profiles')
    .select('email, preferred_language')
    .eq('user_id', userId)
    .maybeSingle()

  if (!isRealEmail(profile?.email)) return null

  const lang = emailLanguage(profile?.preferred_language, notice.lang)
  const [heading, ...lines] = notificationToLines(notice.messages?.[lang] ?? notice.message)
  try {
    const result = await sendEmail('client-notification', profile.email, {
      templateData: { heading, lines, lang },
      idempotencyKey: notice.idempotencyKey,
    })
    if (result.sent) return 'email'
    console.log('[notifyClient] email not sent:', result.reason)
  } catch (error) {
    console.error('[notifyClient] email failed:', error)
  }
  return null
}
