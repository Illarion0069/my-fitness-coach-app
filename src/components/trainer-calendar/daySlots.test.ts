import { describe, expect, it } from 'vitest';
import { trainerDaySlots } from './daySlots';

describe('trainer full-day calendar', () => {
  it('covers all 24 hours at half-hour intervals, including after 19:30', () => {
    expect(trainerDaySlots).toHaveLength(48);
    expect(trainerDaySlots[0]).toBe('00:00');
    expect(trainerDaySlots.at(-1)).toBe('23:30');
    expect(trainerDaySlots.slice(40)).toEqual([
      '20:00', '20:30', '21:00', '21:30', '22:00', '22:30', '23:00', '23:30',
    ]);
    trainerDaySlots.forEach((time, index) => {
      const [hours, minutes] = time.split(':').map(Number);
      expect(hours * 60 + minutes).toBe(index * 30);
    });
  });
});