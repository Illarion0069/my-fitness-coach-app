import { describe, expect, it } from 'vitest';
import { deliverableClientEmail } from './clientEmail';

describe('deliverableClientEmail', () => {
  it('returns a real mailbox so schedule changes can be emailed', () => {
    expect(deliverableClientEmail(' anna@example.com ')).toBe('anna@example.com');
  });

  it('treats phone-alias accounts as having no email', () => {
    expect(deliverableClientEmail('35799123456@phone.fitness.local')).toBe('');
    expect(deliverableClientEmail('35799123456@PHONE.fitness.local')).toBe('');
  });

  it('treats a missing or malformed email as no email', () => {
    expect(deliverableClientEmail(null)).toBe('');
    expect(deliverableClientEmail('')).toBe('');
    expect(deliverableClientEmail('not-an-email')).toBe('');
  });
});
