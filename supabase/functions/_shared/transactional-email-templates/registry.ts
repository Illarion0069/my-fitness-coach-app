import type { ComponentType } from 'npm:react@18.3.1'
import { template as clientNotification } from './client-notification.tsx'
import { template as emailVerificationCode } from './email-verification-code.tsx'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
  /**
   * Transactional mail: sent without the unsubscribe footer and not stopped by
   * an unsubscribe. Set it on templates the recipient needs as a record of
   * something they or the trainer started.
   */
  essential?: boolean
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome.tsx'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  'client-notification': clientNotification,
  'email-verification-code': emailVerificationCode,
}
