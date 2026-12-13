import { describe, expect, it } from 'vitest';
import { cyprusDateFromTimestamp, isEligibleNutritionScore } from '../../supabase/functions/_shared/achievementRules';

describe('nutrition reward evidence', () => {
  it('accepts a server analysis from the same Cyprus day', () => {
    expect(isEligibleNutritionScore('2026-12-14', '2026-12-13T22:30:00Z')).toBe(true);
  });

  it('rejects an analysis backfilled on a later day', () => {
    expect(isEligibleNutritionScore('2026-12-12', '2026-12-13T22:30:00Z')).toBe(false);
  });

  it('rejects missing or invalid server timestamps', () => {
    expect(isEligibleNutritionScore('2026-12-14', null)).toBe(false);
    expect(cyprusDateFromTimestamp('not-a-date')).toBeNull();
  });
});
