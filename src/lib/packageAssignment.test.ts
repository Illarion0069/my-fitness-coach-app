import { describe, expect, it } from 'vitest';
import { isUnlimitedPrice, packageAssignment } from './packageAssignment';
import { unlimitedPeriod } from '../../supabase/functions/_shared/unlimitedMembership';

describe('package assignment by amount paid', () => {
  const now = new Date('2026-12-24T10:00:00Z');
  it('1490 assigns and activates a 30-day membership without a session balance', () => {
    const row = packageAssignment('fictional-client', 0, 1490, 'ru', now);
    expect(row).toMatchObject({ package_type: 'unlimited', total_sessions: 0, price_paid: 1490, activated_at: now.toISOString() });
    expect(unlimitedPeriod(row)).toEqual({ firstDay: '2026-12-24', lastDay: '2027-01-22' });
  });
  it('1490 overrides an entered session count in either language', () => {
    for (const lang of ['ru', 'en']) {
      expect(packageAssignment('fictional-client', 12, 1490, lang, now).total_sessions).toBe(0);
    }
  });
  it('other amounts and no amount preserve ordinary session packages', () => {
    for (const price of [null, 0, 750, 1030, 1489, 1491, 1599]) {
      expect(isUnlimitedPrice(price)).toBe(false);
      expect(packageAssignment('fictional-client', 12, price, 'en', now)).toEqual({
        user_id: 'fictional-client', package_name: '12 sessions', package_type: 'sessions', total_sessions: 12, price_paid: price,
      });
    }
  });
});