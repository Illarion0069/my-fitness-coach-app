import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ScheduleNotifyPrompt, { type ScheduleNotice } from './ScheduleNotifyPrompt';

const insert = vi.fn().mockResolvedValue({ error: null });
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getUser: () => Promise.resolve({ data: { user: { id: 'trainer-1' } } }) },
    from: () => ({ insert }),
  },
}));

const notice = (clientEmail: string | null): ScheduleNotice => ({
  clientUserId: 'client-1',
  clientName: 'Анна',
  clientEmail,
  actionType: 'session_moved',
  details: { en: 'Moved', ru: 'Перенесено' },
});

describe('ScheduleNotifyPrompt', () => {
  beforeEach(() => insert.mockClear());

  it('offers to email the change and names the address, never Telegram', async () => {
    const onClose = vi.fn();
    render(<ScheduleNotifyPrompt lang="ru" notice={notice('anna@example.com')} onClose={onClose} />);
    expect(screen.getByText('anna@example.com')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/telegram/i);
    fireEvent.click(screen.getByRole('button', { name: 'Отправить на почту' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      client_user_id: 'client-1', trainer_user_id: 'trainer-1', action_type: 'session_moved',
    }));
  });

  it('does not queue anything when the trainer declines', () => {
    render(<ScheduleNotifyPrompt lang="ru" notice={notice('anna@example.com')} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Не отправлять' }));
    expect(insert).not.toHaveBeenCalled();
  });

  it('cannot send when the client has no confirmed email', () => {
    render(<ScheduleNotifyPrompt lang="ru" notice={notice('35799123456@phone.fitness.local')} onClose={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Отправить на почту' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Понятно' }));
    expect(insert).not.toHaveBeenCalled();
  });
});
