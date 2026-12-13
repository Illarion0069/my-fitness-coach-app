import { act, cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OnboardingModal from './OnboardingModal';

// Exercise the transition rules without coupling fake timers to animation frames.
vi.mock('framer-motion', async () => {
  const { createElement } = await import('react');
  return {
    AnimatePresence: ({ children }: any) => children,
    motion: new Proxy({}, { get: (_target, tag: string) =>
      ({ children, initial, animate, exit, transition, ...props }: any) => createElement(tag, props, children) }),
  };
});

const state = vi.hoisted(() => ({
  connected: false, code: 'synthetic-code' as string | null, read: vi.fn(),
  refresh: vi.fn(), profileConnected: false,
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({
  user: { id: 'synthetic-client' },
  profile: { full_name: 'Test Client', telegram_link_code: null,
    telegram_chat_id: state.profileConnected ? 'test-chat' : null },
  refreshProfile: state.refresh,
}) }));
vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ lang: 'ru' }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: () => {
    const query = { select: () => query, eq: () => query, maybeSingle: async () => {
      state.read();
      return { data: { telegram_chat_id: state.connected ? 'test-chat' : null,
        telegram_link_code: state.code }, error: null };
    } };
    return query;
  },
  channel: () => { const channel = { on: () => channel, subscribe: () => channel }; return channel; },
  removeChannel: vi.fn(),
} }));

async function flush() {
  await act(async () => { await vi.advanceTimersByTimeAsync(20); });
}
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><OnboardingModal open onClose={vi.fn()}
    onOpenBooking={vi.fn()} onNavigateToTest={vi.fn()} /></QueryClientProvider>);
}
describe('Telegram onboarding return', () => {
  beforeEach(() => {
    vi.useFakeTimers(); state.connected = false; state.profileConnected = false;
    state.code = 'synthetic-code'; state.read.mockClear(); state.refresh.mockClear();
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); });
  it.each(['focus', 'pageshow', 'visibilitychange'])('advances on %s after START without waiting for polling', async (event) => {
    mount(); await flush();
    expect(screen.getByRole('link', { name: 'Открыть Telegram-бот' })).toHaveAttribute('href',
      'https://t.me/LimassolFitness_bot?start=synthetic-code');
    state.connected = true;
    const target = event === 'visibilitychange' ? document : window;
    await act(async () => { target.dispatchEvent(new Event(event)); });
    await flush();
    expect(state.refresh).toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1800); });
    expect(screen.getByRole('heading', { name: 'Забронируй первую тренировку' })).toBeInTheDocument();
  });
  it('advances when already connected before opening', async () => {
    state.profileConnected = true; mount(); await flush();
    await act(async () => { await vi.advanceTimersByTimeAsync(1800); });
    expect(screen.getByRole('heading', { name: 'Забронируй первую тренировку' })).toBeInTheDocument();
  });
  it('does not advance an unconnected account or expose a link without a personal code', async () => {
    state.code = null; mount(); await flush();
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
    expect(screen.getByRole('heading', { name: 'Подключи Telegram' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Открыть Telegram-бот' })).not.toBeInTheDocument();
  });
});