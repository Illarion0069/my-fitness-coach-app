import { describe, expect, it } from 'vitest';
import { translations } from '@/i18n/translations';
import { formatEuro, offerKind, perSessionPrice } from './pricingOffers';

const byId = (id: string) => translations.pricing.packages.find(p => p.id === id)!;

describe('pricing offers', () => {
  it('keeps the per-session price exact to two decimals for every listed offer', () => {
    const perSession = Object.fromEntries(
      translations.pricing.packages.filter(p => !('unlimited' in p)).map(p => [p.id, perSessionPrice(p.price, p.sessions)]),
    );
    expect(perSession).toEqual({ consultation: 50, single: 100, pack8: 93.75, pack12: 85.83, pack20: 79.95 });
  });

  it('formats cents without rounding to whole euros', () => {
    expect(formatEuro(perSessionPrice(byId('pack8').price, byId('pack8').sessions), 'en')).toBe('93.75 €');
    expect(formatEuro(perSessionPrice(byId('pack8').price, byId('pack8').sessions), 'ru')).toBe('93,75 €');
    expect(formatEuro(100, 'en')).toBe('100 €');
  });

  it('states the 20-session validity as 3 months from activation, matching the legal text', () => {
    expect(byId('pack20').period).toEqual({ en: '3 months from activation', ru: '3 месяца с активации' });
  });

  it('keeps the 50 € offer labelled as a consultation', () => {
    expect(byId('consultation')).toMatchObject({ price: 50, label: { en: 'Consultation (1h)', ru: 'Консультация (1 час)' } });
  });

  it('separates one-visit trial offers from regular packages', () => {
    expect(translations.pricing.packages.map(p => offerKind(p.sessions, 'unlimited' in p))).toEqual(['trial', 'trial', 'regular', 'regular', 'regular', 'membership']);
  });

  it('lists Unlimited Personal Training at 1490 € for 30 days from activation', () => {
    expect(byId('unlimited')).toMatchObject({
      price: 1490,
      unlimited: true,
      label: { en: 'Unlimited Personal Training' },
      headline: { en: 'Stop counting workouts.' },
      period: { en: '30 days from activation', ru: '30 дней с активации' },
    });
    expect(formatEuro(byId('unlimited').price, 'en')).toBe('1,490 €');
  });
});
