import { describe, expect, it } from 'vitest';
import {
  UNLIMITED_PRICE, findUnlimitedFor, pickDisplayMembership, unlimitedCoversDate,
  unlimitedDaysLeft, unlimitedPeriod, unlimitedState,
} from '../../supabase/functions/_shared/unlimitedMembership';

// Activated 20 Dec 2026 at 23:30 in Limassol (21:30 UTC).
const m = (over = {}) => ({ package_type: 'unlimited', activated_at: '2026-12-20T21:30:00Z', is_active: true, ...over });

describe('Unlimited Personal Training', () => {
  it('costs 1490 euro', () => expect(UNLIMITED_PRICE).toBe(1490));

  it('is valid for exactly 30 Cyprus calendar days from activation', () => {
    expect(unlimitedPeriod(m())).toEqual({ firstDay: '2026-12-20', lastDay: '2027-01-18' });
    // 00:30 in Limassol on 21 Dec is still 20 Dec in UTC — the Cyprus day wins.
    expect(unlimitedPeriod(m({ activated_at: '2026-12-20T22:30:00Z' }))?.firstDay).toBe('2026-12-21');
  });

  it('authorises a session only when the session date is inside the period', () => {
    expect(unlimitedCoversDate(m(), '2026-12-19')).toBe(false);
    expect(unlimitedCoversDate(m(), '2026-12-20')).toBe(true);
    expect(unlimitedCoversDate(m(), '2027-01-18')).toBe(true);
    expect(unlimitedCoversDate(m(), '2027-01-19')).toBe(false);
  });

  it('authorises nothing before the trainer activates it, and nothing for a session package', () => {
    expect(unlimitedCoversDate(m({ activated_at: null }), '2026-12-25')).toBe(false);
    expect(unlimitedCoversDate({ package_type: 'sessions', activated_at: '2026-12-20T21:30:00Z' }, '2026-12-25')).toBe(false);
  });

  it('expires by itself and counts the remaining days', () => {
    expect(unlimitedState(m({ activated_at: null }), '2026-12-20')).toBe('pending');
    expect(unlimitedState(m(), '2026-12-20')).toBe('active');
    expect(unlimitedState(m(), '2027-01-18')).toBe('active');
    expect(unlimitedState(m(), '2027-01-19')).toBe('expired');
    expect(unlimitedDaysLeft(m(), '2026-12-20')).toBe(30);
    expect(unlimitedDaysLeft(m(), '2027-01-18')).toBe(1);
    expect(unlimitedDaysLeft(m(), '2027-01-19')).toBe(0);
  });

  it('a renewal is a separate period and never stretches the previous one', () => {
    const first = m({ created_at: '2026-12-20T21:30:00Z' });
    const renewal = m({ activated_at: '2027-01-25T08:00:00Z', created_at: '2027-01-25T08:00:00Z' });
    expect(findUnlimitedFor([first, renewal], '2027-01-18')).toBe(first);
    expect(findUnlimitedFor([first, renewal], '2027-01-22')).toBeNull();
    expect(findUnlimitedFor([first, renewal], '2027-01-25')).toBe(renewal);
    expect(pickDisplayMembership([first, renewal], '2027-01-26')).toBe(renewal);
  });
});
