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
    id: 'pk1', user_id: USER_ID, package_name: new URLSearchParams(location.search).get('lang') === 'ru' ? '12 занятий' : '12 sessions', total_sessions: 12, used_sessions: 7,
    is_active: true, expires_at: null, notes: null, price_paid: null, purchased_at: iso(-20), created_at: iso(-20), updated_at: iso(-1),
  }],
  scheduled_sessions: [1, 3, 6].map((d, i) => ({
    id: `s${i}`, user_id: USER_ID, trainer_user_id: TRAINER_ID, session_date: cyprusDate(d), session_time: ['18:00', '09:30', '19:00'][i],
    duration_minutes: 60, is_deducted: false, is_recurring: false, recurrence_day: null, recurrence_time: null,
    recurrence_end_date: null, recurring_exceptions: [], package_id: 'pk1', notes: null, deducted_at: null, created_at: iso(-5), updated_at: iso(-5),
  })),
  session_ledger: [0, 1, 4, 6, 8, 11, 13, 15, 18, 20, 22, 25, 27, 29].map((d, i) => ({ id: `l${i}`, user_id: USER_ID, session_id: null, delta: 1, reason: 'session', created_at: iso(-d) })),
  body_measurements: Array.from({ length: 17 }, (_, i) => {
    // i = weeks ago (0 = this week). Invented, gradual fat-loss trend with small week-to-week noise.
    const d = i * 7;
    const noise = [0, 0.3, -0.2, 0.4, 0.1, -0.3, 0.2, 0.5, -0.1, 0.3, 0, 0.4, -0.2, 0.2, 0.1, 0.3, 0][i];
    const r1 = (n: number) => Math.round(n * 10) / 10;
    return {
      id: `b${i}`, user_id: USER_ID, trainer_user_id: TRAINER_ID, measured_at: cyprusDate(-d), created_at: iso(-d), updated_at: iso(-d),
      weight_kg: r1(82.1 + i * 0.38 + noise), waist_cm: r1(85.5 + i * 0.5 + noise / 2), chest_cm: r1(101 + i * 0.1),
      hips_cm: r1(98 + i * 0.25), left_arm_cm: r1(36.2 - i * 0.04), right_arm_cm: r1(36.6 - i * 0.04),
      left_leg_cm: r1(57 + i * 0.05), right_leg_cm: r1(57.4 + i * 0.05), notes: null,
    };
  }),
  test_results: [{ id: 't1', user_id: USER_ID, test_type: 'baseline', overall_percentage: 72, created_at: iso(-60), answers: {} }],
  nutrition_logs: [...Array.from({ length: 13 }, (_, k) => {
    const i = k + 1;
    const kcal = [2140, 1980, 2210, 2050, 2390, 1890, 2120, 2005, 2260, 1950, 2180, 2075, 1990][k];
    return {
      id: `n${i + 1}`, user_id: USER_ID, log_date: cyprusDate(-i), water_ml: 2000, coffee_cups: 1, tea_cups: 0, alcohol_ml: 0,
      manual_entries: [{ id: `d${i}`, name: 'Day total', meal_type: 'lunch', calories: kcal - 20, protein_g: 125, carbs_g: 230, fat_g: 68, fiber_g: 26 }],
      ai_score: [84, 79, 88, 82, 71, 86, 90, 77, 83, 85, 80, 87, 81][k], ai_feedback: null, ai_analysis: null, notes: null,
      report_pending: false, report_marked_at: null, report_sent_at: null, trainer_override_note: null, trainer_override_score: null,
      created_at: iso(-i), updated_at: iso(-i),
    };
  }), {
    id: 'n1', user_id: USER_ID, log_date: today, manual_entries: manual, water_ml: 1750, coffee_cups: 1, tea_cups: 1, alcohol_ml: 0,
    ai_score: 86, ai_feedback: 'Great protein balance today. Keep adding vegetables at dinner.', ai_analysis: null,
    notes: null, report_pending: false, report_marked_at: null, report_sent_at: null, trainer_override_note: null, trainer_override_score: null,
    created_at: iso(0), updated_at: iso(0),
  }],
  food_photos: [],
  client_achievements: [{ achievement_key: 'nutrition_quality_week_60', user_id: USER_ID }, { achievement_key: 'nutrition_quality_week_75', user_id: USER_ID }],
  avatars: [], pending_notifications: [],
};

const ach = (id: string, key: string, type: string, icon: string, en: string, ru: string, d: number) => ({
  id, achievement_key: key, achievement_type: type, icon, title_en: en, title_ru: ru,
  description_en: en, description_ru: ru, earned_at: iso(-d),
});
export const achievementsResponse = {
  achievements: [
    ach('a1', 'nutrition_streak_3', 'nutrition_streak', '📸', '3-day streak', 'Серия 3 дня', 33),
    ach('a2', 'nutrition_streak_7', 'nutrition_streak', '📷', '7-day streak', 'Серия 7 дней', 29),
    ach('a3', 'nutrition_streak_14', 'nutrition_streak', '🎞️', '14-day streak', 'Серия 14 дней', 22),
    ach('a4', 'nutrition_streak_30', 'nutrition_streak', '🌟', '30-day streak', 'Серия 30 дней', 6),
    ach('a5', 'nutrition_quality_week_60', 'nutrition_quality', '🥉', 'Bronze nutrition', 'Бронза питания', 21),
    ach('a6', 'nutrition_quality_week_75', 'nutrition_quality', '🥈', 'Silver nutrition', 'Серебро питания', 7),
  ],
  quality_streak: { weeks_in_current_cycle: 2, cycles_completed: 1 },
  uncelebrated: [], free_session_granted: false,
};

// Optional invented scenarios for checking the dashboard's other states: ?state=empty|recurring|exhausted|expired|inactive|today
const state = new URLSearchParams(location.search).get('state');
const weeklyRow = (id: string, daysAhead: number, time: string, over: Record<string, unknown> = {}) => ({
  ...tables.scheduled_sessions[0], id, is_recurring: true, session_date: cyprusDate(-28), session_time: null,
  recurrence_day: new Date(`${cyprusDate(daysAhead)}T12:00:00`).getDay(), recurrence_time: time, ...over,
});
if (state === 'empty') {
  for (const t of ['client_packages', 'scheduled_sessions', 'session_ledger', 'body_measurements', 'nutrition_logs', 'test_results', 'client_achievements']) tables[t] = [];
} else if (state === 'recurring') {
  // Weekly booking whose nearest date is skipped, plus one ended series that must not appear.
  tables.scheduled_sessions = [
    weeklyRow('w1', 2, '18:00', { recurring_exceptions: [cyprusDate(2)] }),
    weeklyRow('w2', 4, '08:30'),
    weeklyRow('w3', 1, '07:00', { recurrence_end_date: cyprusDate(-1) }),
    { ...tables.scheduled_sessions[0], id: 's-late', session_date: cyprusDate(12), session_time: '19:00' },
  ];
} else if (state === 'exhausted') {
  Object.assign(tables.client_packages[0], { used_sessions: 12, is_active: false });
  tables.scheduled_sessions = [];
} else if (state === 'expired') {
  Object.assign(tables.client_packages[0], { expires_at: iso(-3) });
} else if (state === 'inactive') {
  Object.assign(tables.client_packages[0], { is_active: false, expires_at: iso(40) });
} else if (state === 'today') {
  // Today's booking already counted this morning, starting within 24 hours.
  tables.scheduled_sessions = [
    { ...tables.scheduled_sessions[0], id: 's-today', session_date: today, session_time: '23:30', is_deducted: true },
    ...tables.scheduled_sessions,
  ];
  Object.assign(tables.client_packages[0], { expires_at: iso(21) });
}
