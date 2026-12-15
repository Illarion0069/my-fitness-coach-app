import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { format } from 'date-fns';
import BookingModal from './BookingModal';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  refreshProfile: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => {
  const packageQuery = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn().mockResolvedValue({
      data: [{ id: 'package-1', total_sessions: 8, used_sessions: 1, expires_at: null }],
    }),
  };
  packageQuery.select.mockReturnValue(packageQuery);
  packageQuery.eq.mockReturnValue(packageQuery);

  return {
    supabase: {
      functions: { invoke: mocks.invoke },
      rpc: vi.fn().mockResolvedValue({ data: [] }),
      from: vi.fn().mockReturnValue(packageQuery),
    },
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'client-1' },
    profile: { email: '35799123456@phone.fitness.local' },
    isTrainer: false,
    refreshProfile: mocks.refreshProfile,
  }),
}));

vi.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({ lang: 'ru' }),
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/analytics', () => ({ trackFunnel: vi.fn() }));
vi.mock('@/lib/gtag', () => ({ trackBookingConversion: vi.fn() }));
vi.mock('./LocalTimeLine', () => ({ default: () => null }));

describe('BookingModal email offer', () => {
  beforeEach(() => {
    Object.defineProperty(window.HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(),
    });
    mocks.invoke.mockReset();
    mocks.invoke.mockImplementation(async (_name: string, { body }: { body: { action: string } }) => {
      if (body.action === 'mySessions') return { data: { sessions: [] }, error: null };
      if (body.action === 'getSlots') {
        return { data: { dayOff: false, slots: [{ time: '10:00', available: true, booked: 0 }] }, error: null };
      }
      if (body.action === 'book') return { data: { success: true, session_id: 'test-session' }, error: null };
      return { data: {}, error: null };
    });
  });

  it('shows the email form only after a registered client successfully books', async () => {
    render(<BookingModal open initialStep="my-sessions" onClose={() => {}} />);

    expect(screen.queryByRole('textbox', { name: 'Почта' })).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Забронировать занятие' }));

    const today = format(new Date(), 'd');
    const todayButton = screen.getAllByRole('button', { name: today })
      .find((button) => !button.hasAttribute('disabled'));
    expect(todayButton).toBeDefined();
    fireEvent.click(todayButton!);

    fireEvent.click(await screen.findByRole('button', { name: '10:00' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Записаться' }));

    expect(await screen.findByRole('textbox', { name: 'Почта' })).toBeInTheDocument();
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith('book-session', {
      body: expect.objectContaining({ action: 'book', time: '10:00' }),
    }));
  });
});
