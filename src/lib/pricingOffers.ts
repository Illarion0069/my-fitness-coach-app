import type { Language } from '@/i18n/translations';

/** Exact price of one session in an offer, rounded to cents (never to whole euros). */
export const perSessionPrice = (price: number, sessions: number): number =>
  Math.round((price / Math.max(1, sessions)) * 100) / 100;

/** Euro amount with at most two decimals, in the site language's number format. */
export const formatEuro = (value: number, lang: Language): string =>
  `${new Intl.NumberFormat(lang === 'ru' ? 'ru-RU' : 'en-GB', { maximumFractionDigits: 2 }).format(value)} €`;

/** One-visit offers are the way to try; multi-session packages are regular training. */
export const offerKind = (sessions: number): 'trial' | 'regular' => (sessions <= 1 ? 'trial' : 'regular');
