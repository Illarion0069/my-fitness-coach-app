import { describe, it, expect } from 'vitest';
import { buildAgenda, nextRecurringDate, packageStatus, packageDaysLeft, pluralRu, daysBetween, type AgendaRow } from './clientAgenda';

// 2026-12-17 is a Thursday; 2026-12-21 the next Monday.
const NOW = { date: '2026-12-17', time: '12:00' };

const weekly = (over: Partial<AgendaRow> = {}): AgendaRow => ({
  id: 'w', is_recurring: true, recurrence_day: 1, recurrence_time: '18:00:00',
  session_date: '2026-11-02', session_time: null, recurring_exceptions: [], ...over,
});
const oneOff = (id: string, date: string, time: string | null = '10:00:00', over: Partial<AgendaRow> = {}): AgendaRow => ({
  id, is_recurring: false, recurrence_day: null, recurrence_time: null, session_date: date, session_time: time, ...over,
});

describe('nextRecurringDate', () => {
  it('lands on the next matching weekday', () => {
    expect(nextRecurringDate(weekly(), NOW)).toBe('2026-12-21');
  });
  it('steps over skipped dates', () => {
    expect(nextRecurringDate(weekly({ recurring_exceptions: ['2026-12-21', '2026-12-28'] }), NOW)).toBe('2027-01-04');
  });
  it('gives nothing once the series has ended', () => {
    expect(nextRecurringDate(weekly({ recurrence_end_date: '2026-12-20' }), NOW)).toBeNull();
    expect(nextRecurringDate(weekly({ recurrence_end_date: '2026-12-21' }), NOW)).toBe('2026-12-21');
  });
  it('never shows a date before the series starts', () => {
    expect(nextRecurringDate(weekly({ session_date: '2027-01-11' }), NOW)).toBe('2027-01-11');
  });
  it('keeps today until the session is over, then moves a week on', () => {
    const thu = weekly({ recurrence_day: 4, recurrence_time: '11:30:00' });
    expect(nextRecurringDate(thu, NOW)).toBe('2026-12-17'); // 11:30–12:30, now 12:00
    expect(nextRecurringDate(thu, { date: '2026-12-17', time: '12:30' })).toBe('2026-12-24');
  });
  it('does not guess when the weekday is missing', () => {
    expect(nextRecurringDate(weekly({ recurrence_day: null }), NOW)).toBeNull();
  });
});

describe('buildAgenda', () => {
  it('orders one-off and weekly bookings by their real date and time', () => {
    const agenda = buildAgenda([oneOff('b', '2026-12-22'), weekly(), oneOff('a', '2026-12-18', '09:00:00')], NOW);
    expect(agenda.map(a => [a.row.id, a.date, a.time])).toEqual([
      ['a', '2026-12-18', '09:00'], ['w', '2026-12-21', '18:00'], ['b', '2026-12-22', '10:00'],
    ]);
  });
  it('drops past and finished bookings, marks one in progress', () => {
    const agenda = buildAgenda([
      oneOff('past', '2026-12-16'), oneOff('done', '2026-12-17', '09:00:00'),
      oneOff('now', '2026-12-17', '11:30:00'), oneOff('later', '2026-12-17', '19:00:00'),
    ], NOW);
    expect(agenda.map(a => [a.row.id, a.inProgress])).toEqual([['now', true], ['later', false]]);
  });
  it("keeps today's already counted booking but no other counted one", () => {
    const agenda = buildAgenda([
      oneOff('today', '2026-12-17', '19:00:00', { is_deducted: true }),
      oneOff('odd', '2026-12-19', '19:00:00', { is_deducted: true }),
    ], NOW);
    expect(agenda.map(a => a.row.id)).toEqual(['today']);
  });
  it('lists a weekly booking without a weekday last, with no date', () => {
    const agenda = buildAgenda([weekly({ id: 'x', recurrence_day: null }), oneOff('a', '2027-03-01')], NOW);
    expect(agenda.map(a => [a.row.id, a.date])).toEqual([['a', '2027-03-01'], ['x', null]]);
  });
  it('is empty when nothing is booked', () => {
    expect(buildAgenda([], NOW)).toEqual([]);
  });
});

describe('packageStatus', () => {
  const nowMs = new Date('2026-12-17T10:00:00Z').getTime();
  const pkg = (over = {}) => ({ total_sessions: 12, used_sessions: 7, is_active: true, expires_at: null, ...over });
  it('covers every state the package model has', () => {
    expect(packageStatus(null, nowMs)).toBe('none');
    expect(packageStatus(pkg(), nowMs)).toBe('active');
    expect(packageStatus(pkg({ used_sessions: 12 }), nowMs)).toBe('exhausted');
    expect(packageStatus(pkg({ expires_at: '2026-12-16T10:00:00Z' }), nowMs)).toBe('expired');
    expect(packageStatus(pkg({ is_active: false }), nowMs)).toBe('inactive');
  });
  it('counts days left like the balance card always did', () => {
    expect(packageDaysLeft(pkg({ expires_at: '2026-12-20T09:00:00Z' }), nowMs)).toBe(3);
    expect(packageDaysLeft(pkg(), nowMs)).toBeNull();
  });
});

describe('wording helpers', () => {
  it('picks Russian plural forms', () => {
    const f: [string, string, string] = ['день', 'дня', 'дней'];
    expect([1, 2, 5, 11, 12, 21, 22, 25, 111].map(n => pluralRu(n, f))).toEqual(['день', 'дня', 'дней', 'дней', 'дней', 'день', 'дня', 'дней', 'дней']);
  });
  it('counts calendar days', () => {
    expect(daysBetween('2026-12-17', '2026-12-18')).toBe(1);
    expect(daysBetween('2026-12-17', '2027-01-04')).toBe(18);
  });
});
