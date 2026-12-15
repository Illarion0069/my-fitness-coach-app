import { describe, expect, it } from 'vitest';
import { deliverableClientEmail, shouldOfferClientEmailAfterBooking } from './clientEmail';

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

describe('shouldOfferClientEmailAfterBooking', () => {
  const clientWithoutEmail = {
    signedIn: true,
    isTrainer: false,
    profileLoaded: true,
    email: '35799123456@phone.fitness.local',
  };

  it('offers email to a registered client with a phone-alias account', () => {
    expect(shouldOfferClientEmailAfterBooking(clientWithoutEmail)).toBe(true);
  });

  it('does not offer email to a client who already has a real mailbox', () => {
    expect(shouldOfferClientEmailAfterBooking({ ...clientWithoutEmail, email: 'anna@example.com' })).toBe(false);
  });

  it('does not offer account email to a guest', () => {
    expect(shouldOfferClientEmailAfterBooking({ ...clientWithoutEmail, signedIn: false })).toBe(false);
  });

  it('does not offer client email in the trainer account or client preview', () => {
    expect(shouldOfferClientEmailAfterBooking({ ...clientWithoutEmail, isTrainer: true })).toBe(false);
  });

  it('waits for the profile instead of flashing the prompt during loading', () => {
    expect(shouldOfferClientEmailAfterBooking({ ...clientWithoutEmail, profileLoaded: false })).toBe(false);
  });
});
