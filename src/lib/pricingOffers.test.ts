import { describe, expect, it } from 'vitest';
import { translations } from '@/i18n/translations';
import { formatEuro, offerKind, perSessionPrice } from './pricingOffers';

const byId = (id: string) => translations.pricing.packages.find(p => p.id === id)!;

describe('pricing offers', () => {
  it('keeps the per-session price exact to two decimals for every listed offer', () => {
    const perSession = Object.fromEntries(
      translations.pricing.packages.map(p => [p.id, perSessionPrice(p.price, p.sessions)]),
    );
    expect(perSession).toEqual({ consultation: 50, single: 100, pack8: 93.75, pack12: 85.83, pack20: 79.95 });
  });

  it('formats cents without rounding to whole euros', () => {
    expect(formatEuro(perSessionPrice(byId('pack8').price, byId('pack8').sessions), 'en')).toBe('93.75 €');
    expect(formatEuro(perSessionPrice(byId('pack8').price, byId('pack8').sessions), 'ru')).toBe('93,75 €');
    expect(formatEuro(100, 'en')).toBe('100 €');
  });

  it('separates one-visit trial offers from regular packages', () => {
    expect(translations.pricing.packages.map(p => offerKind(p.sessions))).toEqual(['trial', 'trial', 'regular', 'regular', 'regular']);
  });
});
