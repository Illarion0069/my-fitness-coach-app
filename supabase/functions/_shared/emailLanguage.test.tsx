import * as React from 'npm:react@18.3.1';
import { renderAsync } from 'npm:@react-email/components@0.0.22';
import { assertEquals, assertMatch, assertNotMatch } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { SignupEmail } from './email-templates/signup.tsx';
import { InviteEmail } from './email-templates/invite.tsx';
import { MagicLinkEmail } from './email-templates/magic-link.tsx';
import { RecoveryEmail } from './email-templates/recovery.tsx';
import { EmailChangeEmail } from './email-templates/email-change.tsx';
import { ReauthenticationEmail } from './email-templates/reauthentication.tsx';
import { template as verification } from './transactional-email-templates/email-verification-code.tsx';
import { template as notification } from './transactional-email-templates/client-notification.tsx';
import { authEmailCopy, bookingConfirmation } from './emailLanguage.ts';

const templates = { signup: SignupEmail, invite: InviteEmail, magiclink: MagicLinkEmail, recovery: RecoveryEmail, email_change: EmailChangeEmail, reauthentication: ReauthenticationEmail };
for (const lang of ['ru', 'en'] as const) {
  for (const [type, Template] of Object.entries(templates)) {
    Deno.test(`${type} renders only ${lang}, including subject and button`, async () => {
      const props = { lang, siteName: 'Limassol Fitness', siteUrl: 'https://example.test', recipient: 'client@example.test', confirmationUrl: 'https://example.test', token: '123456', oldEmail: 'old@example.test', newEmail: 'new@example.test', email: 'client@example.test' };
      const html = await renderAsync(React.createElement(Template as React.ComponentType<typeof props>, props));
      assertMatch(html, new RegExp(`lang="${lang}"`));
      const plain = await renderAsync(React.createElement(Template as React.ComponentType<typeof props>, props), { plainText: true });
      const content = plain.replace(/https?:\/\/\S+/g, '').replace(/[a-z]+@example\.test/g, '').replaceAll('Limassol Fitness', '').replaceAll('example.test', '');
      if (lang === 'ru') assertNotMatch(content, /[a-z]{2,}/i);
      else assertNotMatch(content, /[А-Яа-яЁё]/);
      assertMatch(html, new RegExp(authEmailCopy[type as keyof typeof authEmailCopy][lang].heading));
    });
  }
  Deno.test(`email code renders only ${lang} and preserves code and validity`, async () => {
    const text = await renderAsync(React.createElement(verification.component, { lang, code: '123456' }), { plainText: true });
    assertMatch(text, /123456/); assertMatch(text, /15/);
    const content = text.replaceAll('LIMASSOL FITNESS', '');
    if (lang === 'ru') assertNotMatch(content, /[a-z]{2,}/i);
    else assertNotMatch(content, /[А-Яа-яЁё]/);
    assertEquals(typeof verification.subject, 'function');
  });
  Deno.test(`booking confirmation renders ${lang} map label and body`, async () => {
    const [heading, ...lines] = bookingConfirmation('2026-12-29', '17:30', false, lang).split('\n\n');
    const text = await renderAsync(React.createElement(notification.component, { lang, heading, lines }), { plainText: true });
    assertMatch(text, new RegExp(lang === 'ru' ? 'ЗАПИСЬ ПОДТВЕРЖДЕНА' : 'BOOKING CONFIRMED'));
    assertMatch(text, new RegExp(lang === 'ru' ? 'Открыть в Google Картах' : 'Open in Google Maps'));
    assertNotMatch(text, new RegExp(lang === 'ru' ? 'Booking confirmed|Open in Google Maps' : 'Запись подтверждена|Открыть в Google Картах'));
  });
}
