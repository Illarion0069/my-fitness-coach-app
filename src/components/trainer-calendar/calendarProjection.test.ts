import { describe, expect, it } from 'vitest';
import { positionEntries, type TimelineEntry } from './DayTimeline';

describe('calendar presentation', () => {
  it('positions events without changing stored identifiers, times, durations or recurrence', () => {
    const entries: TimelineEntry[] = [
      { id: 'recurring-session', kind: 'session', title: 'Client', time: '09:00', durationMinutes: 60, isRecurring: true, tone: 'session' },
      { id: 'personal-block', kind: 'block', title: 'Appointment', time: '09:30', durationMinutes: 30, isRecurring: false, tone: 'personal' },
      { id: 'late-session', kind: 'session', title: 'Late client', time: '23:00', durationMinutes: 60, isRecurring: false, tone: 'session' },
    ];
    const original = structuredClone(entries);
    const projected = positionEntries(entries);
    expect(entries).toEqual(original);
    expect(projected.map(({ startMinutes, endMinutes, lane, laneCount, ...entry }) => entry)).toEqual(original);
    expect(projected[0].laneCount).toBe(2);
    expect(projected[1].lane).toBe(1);
    expect(projected[2].startMinutes).toBe(1380);
    expect(projected[2].endMinutes).toBe(1440);
  });
});