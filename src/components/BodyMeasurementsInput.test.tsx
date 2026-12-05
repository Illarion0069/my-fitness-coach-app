import { cleanup, render } from '@testing-library/react';
import { fireEvent, screen, waitFor } from '@testing-library/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BodyMeasurementsInput from './BodyMeasurementsInput';

const state = vi.hoisted(() => ({ weight: 90, orders: vi.fn(), insert: vi.fn() }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: { id: 'synthetic-trainer' } } }) },
  from: (table: string) => {
    const query = {
      select: () => query,
      eq: () => query,
      not: () => query,
      order: (...args: unknown[]) => { state.orders(...args); return query; },
      limit: () => query,
      maybeSingle: async () => ({ data: table === 'profiles'
        ? { height_cm: 186, birth_date: '1990-01-01', gender: 'male' }
        : { weight_kg: state.weight } }),
      update: () => ({ eq: async () => ({ error: null }) }),
      insert: state.insert,
    };
    return query;
  },
} }));

describe('BMI from each new measurement', () => {
  beforeEach(() => {
    state.weight = 90;
    state.orders.mockClear();
    state.insert.mockReset();
    state.insert.mockImplementation(async (row: { weight_kg?: number }) => {
      if (row.weight_kg != null) state.weight = row.weight_kg;
      return { error: null };
    });
  });
  afterEach(cleanup);

  it('recalculates 90 kg at 186 cm to 26.0, then uses each entered and saved weight', async () => {
    render(<BodyMeasurementsInput userId="synthetic-client" lang="en" />);
    await waitFor(() => expect(screen.getByText('26', { selector: 'b' })).toBeInTheDocument());
    // The first button opens measurement entry; all writes stay in this mock.
    fireEvent.click(screen.getAllByRole('button')[0]);
    fireEvent.change(screen.getByPlaceholderText('75.0'), { target: { value: '88' } });
    expect(screen.getByText('25.4', { selector: 'b' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(state.insert).toHaveBeenCalledWith(expect.objectContaining({ weight_kg: 88 })));
    await waitFor(() => expect(screen.queryByPlaceholderText('75.0')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByText('25.4', { selector: 'b' })).toBeInTheDocument());
    fireEvent.click(screen.getAllByRole('button')[0]);
    expect(screen.getByPlaceholderText('75.0')).toHaveValue(null);
    fireEvent.change(screen.getByPlaceholderText('75.0'), { target: { value: '92' } });
    expect(screen.getByText('26.6', { selector: 'b' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByPlaceholderText('75.0')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByText('26.6', { selector: 'b' })).toBeInTheDocument());
  });

  it('selects the newest non-null weight, breaking same-day ties by creation time', async () => {
    render(<BodyMeasurementsInput userId="synthetic-client" lang="en" />);
    await waitFor(() => expect(state.orders).toHaveBeenCalledWith('measured_at', { ascending: false }));
    expect(state.orders).toHaveBeenCalledWith('created_at', { ascending: false });
  });
});