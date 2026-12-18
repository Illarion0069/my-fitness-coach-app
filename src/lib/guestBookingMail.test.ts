import { describe, expect, it } from 'vitest';
import {
  buildGuestMail, GUEST_PAYMENT_URL, GUEST_REBOOK_URL, nextGuestStatus, normalizeGuestEmail, guestKindFromNotes,
} from '../../supabase/functions/_shared/guestBookingMail';

const booking = { guest_name: 'Anna', session_date: '2026-12-22', session_time: '10:00:00', kind: 'session' as const };

describe('guest booking letters', () => {
  it('sends the payment link with the request and with the confirmation', () => {
    for (const event of ['received', 'confirmed'] as const) {
      const mail = buildGuestMail(event, booking, 'ru');
      expect(mail.action.url).toBe(GUEST_PAYMENT_URL);
      expect(mail.action.label).toContain('100€');
    }
  });

  it('says the request still waits for the trainer', () => {
    expect(buildGuestMail('received', booking, 'ru').lines.join(' ')).toContain('Тренер подтвердит запись');
    expect(buildGuestMail('received', booking, 'en').lines.join(' ')).toContain('trainer will confirm');
  });

  it('a declined request offers another time instead of payment', () => {
    const mail = buildGuestMail('declined', booking, 'en');
    expect(mail.action.url).toBe(GUEST_REBOOK_URL);
    expect(JSON.stringify(mail)).not.toContain(GUEST_PAYMENT_URL);
  });

  it('prices a consultation at 50€ and shows Limassol wall-clock time', () => {
    const mail = buildGuestMail('received', { ...booking, kind: 'consultation' }, 'en');
    expect(mail.action.label).toContain('50€');
    expect(mail.lines.join(' ')).toContain('22 December at 10:00');
  });

  it('only a pending request can be confirmed or declined', () => {
    expect(nextGuestStatus('pending', 'confirm')).toBe('confirmed');
    expect(nextGuestStatus('pending', 'reject')).toBe('rejected');
    expect(nextGuestStatus('confirmed', 'reject')).toBeNull();
    expect(nextGuestStatus('rejected', 'confirm')).toBeNull();
    expect(nextGuestStatus('pending', 'delete')).toBeNull();
  });

  it('accepts only a real email address', () => {
    expect(normalizeGuestEmail(' Anna@Mail.com ')).toBe('anna@mail.com');
    expect(normalizeGuestEmail('anna@mail')).toBeNull();
    expect(normalizeGuestEmail('35799@phone.fitness.local')).toBeNull();
    expect(normalizeGuestEmail(undefined)).toBeNull();
  });

  it('reads the booked service from the stored note', () => {
    expect(guestKindFromNotes('Тренировка 100€')).toBe('session');
    expect(guestKindFromNotes('Знакомство-консультация 50€')).toBe('consultation');
  });
});
