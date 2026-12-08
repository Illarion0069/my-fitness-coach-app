import { describe, expect, it } from 'vitest';
import { trainerDaySlots } from './daySlots';

describe('trainer calendar display range', () => {
  it('runs from 06:00 to 23:00 at half-hour intervals', () => {
    expect(trainerDaySlots).toHaveLength(35);
    expect(trainerDaySlots[0]).toBe('06:00');
    expect(trainerDaySlots.at(-1)).toBe('23:00');
    expect(trainerDaySlots.slice(-4)).toEqual(['21:30', '22:00', '22:30', '23:00']);
    trainerDaySlots.forEach((time, index) => {
      const [hours, minutes] = time.split(':').map(Number);
      expect(hours * 60 + minutes).toBe(6 * 60 + index * 30);
    });
  });

  it('never shows hours outside 06:00–23:00', () => {
    trainerDaySlots.forEach((time) => {
      const [hours, minutes] = time.split(':').map(Number);
      const total = hours * 60 + minutes;
      expect(total).toBeGreaterThanOrEqual(6 * 60);
      expect(total).toBeLessThanOrEqual(23 * 60);
    });
  });
});
