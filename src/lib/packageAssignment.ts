import { UNLIMITED_NAME, UNLIMITED_PRICE, UNLIMITED_TYPE } from '../../supabase/functions/_shared/unlimitedMembership';

export const isUnlimitedPrice = (price: number | null): boolean => price === UNLIMITED_PRICE;

/** Only new assignments use the current tariff; existing packages keep their type. */
export function packageAssignment(userId: string, sessions: number, price: number | null, lang: string, now = new Date()) {
  const unlimited = isUnlimitedPrice(price);
  return {
    user_id: userId,
    package_name: unlimited ? UNLIMITED_NAME : `${sessions} ${lang === 'en' ? 'sessions' : 'занятий'}`,
    package_type: unlimited ? UNLIMITED_TYPE : 'sessions',
    total_sessions: unlimited ? 0 : sessions,
    price_paid: price,
    ...(unlimited ? { activated_at: now.toISOString() } : {}),
  };
}