import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, cleanup, act } from '@testing-library/react';
import { afterEach } from 'vitest';
import DayTimeline, { positionEntries, type TimelineEntry } from './DayTimeline';
import { dragTime, edgeScroll, moveRecurringDay } from './moveEntry';
afterEach(cleanup);
const entry: TimelineEntry = { id: 'test', title: 'Test client', kind: 'session', time: '07:00', durationMinutes: 60, isRecurring: true, tone: 'session' };
const setup = (day = vi.fn(), series = vi.fn()) => {
  render(<DayTimeline lang="en" entries={[entry]} slots={['06:00', '06:30', '07:00', '07:30']} isToday={false} onDeleteEntry={vi.fn()} onDeleteEntryDay={vi.fn()} onDeleteEntrySeries={vi.fn()} onSelectTime={vi.fn()} onMoveEntry={series} onMoveEntryDay={day} />);
  fireEvent.click(screen.getByRole('button', { name: /Test client 07:00/ }));
  fireEvent.change(screen.getByLabelText('New event time'), { target: { value: '17:30' } });
  fireEvent.click(screen.getByRole('button', { name: /^Save$/ }));
};
describe('trainer move', () => {
  it('moves 07:00 to 17:30 only on the selected day', async () => {
    const day = vi.fn(); const series = vi.fn(); setup(day, series);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Move this day only' })); });
    expect(day).toHaveBeenCalledWith(positionEntries([entry])[0], '17:30'); expect(series).not.toHaveBeenCalled();
  });
  it('can move the entire series explicitly', async () => {
    const series = vi.fn(); const day = vi.fn(); setup(day, series);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Move entire series' })); });
    expect(series).toHaveBeenCalledWith(positionEntries([entry])[0], '17:30'); expect(day).not.toHaveBeenCalled();
  });
  it('keeps retry available after a rejected save', async () => {
    setup(vi.fn().mockRejectedValue(new Error('denied')));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Move this day only' })); });
    expect(await screen.findByRole('button', { name: 'Move this day only' })).toBeInTheDocument();
    expect((await screen.findAllByRole('alert'))[0]).toHaveTextContent('Could not move');
  });
  it('does not hide the original when creating the replacement fails', async () => {
    const exclude = vi.fn(); const rollback = vi.fn();
    await expect(moveRecurringDay(vi.fn().mockRejectedValue(new Error('insert')), exclude, rollback)).rejects.toThrow('insert');
    expect(exclude).not.toHaveBeenCalled(); expect(rollback).not.toHaveBeenCalled();
  });
  it('creates the replacement before excluding the original', async () => {
    const calls: string[] = [];
    await moveRecurringDay(async () => { calls.push('create'); return 'new'; }, async () => { calls.push('exclude'); }, vi.fn());
    expect(calls).toEqual(['create', 'exclude']);
  });
  it('cleans up the replacement when exclusion fails', async () => {
    const rollback = vi.fn();
    await expect(moveRecurringDay(async () => 'new', vi.fn().mockRejectedValue(new Error('update')), rollback)).rejects.toThrow('update');
    expect(rollback).toHaveBeenCalledWith('new');
  });
  it('includes scrolled distance in snapped time and clamps to displayed slots', () => {
    expect(dragTime(23 * 44, 44, 360, 1380)).toBe('17:30');
    expect(dragTime(-500, 44, 360, 1380)).toBe('06:00');
    expect(dragTime(10000, 44, 360, 1380)).toBe('23:00');
  });
  it('scrolls only near edges, in the direction of the pointer', () => {
    expect(edgeScroll(790, 0, 800)).toBeGreaterThan(0);
    expect(edgeScroll(10, 0, 800)).toBeLessThan(0);
    expect(edgeScroll(400, 0, 800)).toBe(0);
  });
});
