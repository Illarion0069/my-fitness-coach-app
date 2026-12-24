import { describe, expect, it } from 'vitest';
import { authEmailCopy, bookingConfirmation, emailLanguage, verificationEmailCopy } from '../../supabase/functions/_shared/emailLanguage';
import { buildGuestMail } from '../../supabase/functions/_shared/guestBookingMail';

describe('confirmation emails follow the recipient language', () => {
  it('uses the recipient preference instead of the trainer language', () => {
    expect(emailLanguage('ru', 'en')).toBe('ru');
    expect(emailLanguage('en', 'ru')).toBe('en');
    expect(emailLanguage(null, 'ru')).toBe('ru');
    expect(emailLanguage(null)).toBe('en');
  });
  it.each(['ru', 'en'] as const)('localizes booking dates and cancellation rules in %s', lang => {
    for (const unlimited of [false, true]) {
      const text = bookingConfirmation('2026-12-29', '17:30:00', unlimited, lang);
      expect(text).toContain(lang === 'ru' ? 'вторник, 29 декабря' : 'Tuesday 29 December');
      expect(text).toContain('17:30');
      expect(text).toContain(unlimited ? (lang === 'ru' ? 'до начала' : 'before the session starts') : '24');
      if (lang === 'en') expect(text).not.toMatch(/[А-Яа-яЁё]/);
      else expect(text).not.toMatch(/[a-z]/i);
    }
  });
  it.each(['ru', 'en'] as const)('uses only %s for all six auth subjects, bodies and buttons', lang => {
    for (const kind of Object.keys(authEmailCopy) as (keyof typeof authEmailCopy)[]) {
      const text = Object.values(authEmailCopy[kind][lang]).join(' ').replace(/Limassol Fitness/g, '');
      if (lang === 'en') expect(text).not.toMatch(/[А-Яа-яЁё]/);
      else expect(text).not.toMatch(/[a-z]/i);
    }
    const code = Object.values(verificationEmailCopy[lang]).join(' ').replace(/Limassol Fitness/g, '');
    expect(code).toContain('15');
    if (lang === 'en') expect(code).not.toMatch(/[А-Яа-яЁё]/);
    else expect(code).not.toMatch(/[a-z]/i);
  });
  it.each(['ru', 'en'] as const)('keeps guest receipt and trainer decisions in the booking language %s', lang => {
    for (const event of ['received', 'confirmed', 'declined'] as const) {
      const mail = buildGuestMail(event, { guest_name: 'Test', session_date: '2026-12-29', session_time: '17:30', kind: 'session' }, lang);
      expect(mail.lang).toBe(lang);
      const text = [mail.subject, ...mail.lines, mail.action.label].join(' ');
      if (lang === 'en') expect(text).not.toMatch(/[А-Яа-яЁё]/);
      else expect(text.replace(/Test/g, '').replace(/Revolut/g, '')).not.toMatch(/[a-z]/i);
    }
  });
});
