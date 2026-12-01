// Synthetic, invented data only. No real client is represented here.
export const USER_ID = '00000000-0000-4000-8000-000000000001';
export const TRAINER_ID = '00000000-0000-4000-8000-000000000099';

const cyprusDate = (offsetDays = 0) => {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Nicosia' });
};
const iso = (offsetDays: number) => `${cyprusDate(offsetDays)}T12:00:00+02:00`;
const today = cyprusDate(0);

const manual = [
  { id: 'm1', name: 'Greek yogurt with berries', meal_type: 'breakfast', calories: 320, protein_g: 24, carbs_g: 38, fat_g: 7, fiber_g: 6 },
  { id: 'm2', name: 'Grilled chicken, rice, salad', meal_type: 'lunch', calories: 610, protein_g: 48, carbs_g: 62, fat_g: 16, fiber_g: 8 },
  { id: 'm3', name: 'Halloumi & vegetable bowl', meal_type: 'dinner', calories: 520, protein_g: 31, carbs_g: 34, fat_g: 26, fiber_g: 9 },
];

export const tables: Record<string, any[]> = {
  profiles: [{
    id: 'p1', user_id: USER_ID, full_name: 'Alex Demo', email: 'demo@example.invalid', phone: '+000 0000000',
    gender: 'male', avatar_url: null, height_cm: 180, weight_kg: 82, birth_date: '1990-05-10',
    nutrition_goal: 'fat_loss', daily_calorie_goal: null, calorie_goal_auto: true, preferred_language: new URLSearchParams(location.search).get('lang') === 'ru' ? 'ru' : 'en',
    telegram_link_code: null, telegram_chat_id: null, trainer_user_id: TRAINER_ID,
  }],
  user_roles: [{ user_id: USER_ID, role: 'client' }],
  client_packages: [{
    id: 'pk1', user_id: USER_ID, package_name: new URLSearchParams(location.search).get('lang') === 'ru' ? '12 занятий' : '12 sessions', total_sessions: 12, used_sessions: 5,
    is_active: true, expires_at: null, notes: null, price_paid: null, purchased_at: iso(-20), created_at: iso(-20), updated_at: iso(-1),
  }],
  scheduled_sessions: [1, 3, 6].map((d, i) => ({
    id: `s${i}`, user_id: USER_ID, trainer_user_id: TRAINER_ID, session_date: cyprusDate(d), session_time: ['18:00', '09:30', '19:00'][i],
    duration_minutes: 60, is_deducted: false, is_recurring: false, recurrence_day: null, recurrence_time: null,
    recurrence_end_date: null, recurring_exceptions: [], package_id: 'pk1', notes: null, deducted_at: null, created_at: iso(-5), updated_at: iso(-5),
  })),
  session_ledger: [2, 5, 9, 12, 16].map((d, i) => ({ id: `l${i}`, user_id: USER_ID, session_id: null, delta: 1, reason: 'session', created_at: iso(-d) })),
  body_measurements: [0, 14, 28, 42, 56].map((d, i) => ({
    id: `b${i}`, user_id: USER_ID, trainer_user_id: TRAINER_ID, measured_at: cyprusDate(-d), created_at: iso(-d), updated_at: iso(-d),
    weight_kg: +(82 + i * 0.9).toFixed(1), waist_cm: 86 + i * 1.2, chest_cm: 101, hips_cm: 98 + i * 0.5,
    left_arm_cm: 36, right_arm_cm: 36.5, left_leg_cm: 57, right_leg_cm: 57.5, notes: null,
  })),
  test_results: [{ id: 't1', user_id: USER_ID, test_type: 'baseline', overall_percentage: 72, created_at: iso(-60), answers: {} }],
  nutrition_logs: [{
    id: 'n1', user_id: USER_ID, log_date: today, manual_entries: manual, water_ml: 1750, coffee_cups: 1, tea_cups: 1, alcohol_ml: 0,
    ai_score: 86, ai_feedback: 'Great protein balance today. Keep adding vegetables at dinner.', ai_analysis: null,
    notes: null, report_pending: false, report_marked_at: null, report_sent_at: null, trainer_override_note: null, trainer_override_score: null,
    created_at: iso(0), updated_at: iso(0),
  }],
  food_photos: [],
  client_achievements: [{ achievement_key: 'nutrition_quality_week_75', user_id: USER_ID }],
  avatars: [], pending_notifications: [],
};

const ach = (id: string, key: string, type: string, icon: string, en: string, ru: string, d: number) => ({
  id, achievement_key: key, achievement_type: type, icon, title_en: en, title_ru: ru,
  description_en: en, description_ru: ru, earned_at: iso(-d),
});
export const achievementsResponse = {
  achievements: [
    ach('a1', 'streak_3', 'nutrition_streak', '📸', '3-day streak', 'Серия 3 дня', 30),
    ach('a2', 'streak_7', 'nutrition_streak', '📷', '7-day streak', 'Серия 7 дней', 25),
    ach('a3', 'streak_14', 'nutrition_streak', '🎞️', '14-day streak', 'Серия 14 дней', 18),
    ach('a4', 'nutrition_quality_week_75', 'nutrition_quality', '🥉', 'Bronze week', 'Бронзовая неделя', 7),
  ],
  quality_streak: { weeks_in_current_cycle: 2, cycles_completed: 1 },
  uncelebrated: [], free_session_granted: false,
};
