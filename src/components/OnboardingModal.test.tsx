import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import OnboardingModal from './OnboardingModal';

// Exercise the step transitions without coupling fake timers to animation frames.
vi.mock('framer-motion', async () => {
  const { createElement } = await import('react');
  return {
    AnimatePresence: ({ children }: any) => children,
    motion: new Proxy({}, { get: (_target, tag: string) =>
      ({ children, initial, animate, exit, transition, ...props }: any) => createElement(tag, props, children) }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'synthetic-client' }, profile: { full_name: 'Test Client' } }),
}));
vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ lang: 'ru' }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    channel: () => { const channel = { on: () => channel, subscribe: () => channel }; return channel; },
    removeChannel: vi.fn(),
  },
}));

function mount() {
  render(
    <OnboardingModal
      open
      onClose={vi.fn()}
      onOpenBooking={vi.fn()}
      onNavigateToTest={vi.fn()}
    />
  );
}

describe('Onboarding steps', () => {
  afterEach(cleanup);

  it('opens on the booking step and never offers a Telegram link', () => {
    mount();
    expect(screen.getByRole('heading', { name: 'Забронируй первую тренировку' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Telegram/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Подключи Telegram/i)).not.toBeInTheDocument();
  });

  it('moves to the health test step when the booking step is skipped', async () => {
    mount();
    await act(async () => { screen.getByRole('button', { name: 'Пропустить →' }).click(); });
    expect(screen.getByRole('heading', { name: 'Пройди тест здоровья' })).toBeInTheDocument();
  });
});
