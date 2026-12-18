import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import ClientDashboard from './ClientDashboard';

const state = vi.hoisted(() => ({
  sessions: [] as any[],
  reads: 0,
  user: { id: 'test-client' },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({
  user: state.user, profile: { full_name: 'Test', email: 'test@example.com' },
  isTrainer: false, loading: false, refreshProfile: vi.fn(),
}) }));
vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ lang: 'en' }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/hooks/useNutritionTargets', () => ({ useNutritionTargets: () => ({ calories: 2000 }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: (table: string) => {
    const q: any = {};
    for (const method of ['select', 'eq', 'or', 'order', 'limit', 'gt', 'like']) q[method] = () => q;
    q.maybeSingle = async () => ({ data: null });
    q.then = (resolve: any) => {
      if (table === 'scheduled_sessions') state.reads++;
      return Promise.resolve({ data: table === 'scheduled_sessions' ? [...state.sessions] : [], error: null }).then(resolve);
    };
    return q;
  },
  channel: () => { const c: any = {}; c.on = () => c; c.subscribe = () => c; return c; },
  removeChannel: vi.fn(),
} }));
vi.mock('./BookingModal', () => ({ default: ({ open, onClose, onBooked }: any) => open ? (
  <button onClick={() => { onClose(); onBooked?.(); }}>Done</button>
) : null }));
vi.mock('./AchievementsWidget', () => ({ default: () => null }));
vi.mock('./AvatarTierBadge', () => ({ default: () => null, highestTierFromKeys: () => null }));
vi.mock('./HintDot', () => ({ default: () => null, markHintSeen: vi.fn() }));
vi.mock('./FaceHint', () => ({ default: () => null }));
vi.mock('./LanguageSwitch', () => ({ default: () => null }));
vi.mock('./LocalTimeLine', () => ({ default: () => null }));
vi.mock('./BodyMeasurementsDetail', () => ({ default: () => null }));
vi.mock('./ClientTestHistory', () => ({ default: () => null }));
vi.mock('./NutritionDiary', () => ({ default: () => null }));
vi.mock('./ClientSettings', () => ({ default: () => null }));
vi.mock('./SessionLedgerHistory', () => ({ default: () => null }));

const session = (id: string, time: string) => ({
  id, session_date: '2099-12-21', session_time: time,
  is_recurring: false, is_deducted: false, duration_minutes: 60,
});

describe('Client dashboard booking refresh without realtime', () => {
  beforeEach(() => { state.sessions = []; state.reads = 0; });

  it('shows the newly booked next workout after Done without remounting', async () => {
    render(<ClientDashboard />);
    expect(await screen.findByTestId('next-workout-empty')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Book a Session$/ }));
    const reads = state.reads;
    state.sessions = [session('new-booking', '10:00:00'), session('second-booking', '12:00:00')];
    fireEvent.click(screen.getByRole('button', { name: /^Done$/ }));
    expect(await within(screen.getByTestId('next-workout')).findByText('10:00')).toBeInTheDocument();
    expect(state.reads).toBeGreaterThan(reads);
    expect(screen.queryByTestId('next-workout-empty')).toBeNull();
  });
});
