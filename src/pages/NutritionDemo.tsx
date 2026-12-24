import { useCallback, useEffect, useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, ChevronLeft, ChevronRight, Loader2, Mic, MoreHorizontal, Play, X } from 'lucide-react';
import BrandMark from '@/components/BrandMark';
import RecommendationsResult from '@/components/nutrition/RecommendationsResult';
import RecommendationsSheet from '@/components/nutrition/RecommendationsSheet';
import RecommendationsBody from '@/components/nutrition/RecommendationsBody';
import { useRevealRecommendations } from '@/hooks/useRevealRecommendations';
import {
  formatAnalyzedTime, pickRecommendationLead, resolveRecsPhase, type RecsLang, type RecsSignal,
} from '@/lib/recommendationsView';

/**
 * Изолированное демо рекомендаций после фото еды. Только вымышленные данные:
 * страница ничего не запрашивает и не сохраняет, фото и аккаунты не используются.
 */

interface DemoDay { score: number | null; analyzedAt: string | null; analysis: any | null }
interface DemoItem { name: { ru: string; en: string }; kcal: number; photo?: boolean }

const BREAKFAST_MEAL = {
  meal_type: 'breakfast', score: 86, estimated_calories: 420,
  positives_ru: ['Белок в начале дня — около 25 г', 'Овощи и цельнозерновой хлеб дали клетчатку'],
  positives_en: ['Protein early in the day — about 25 g', 'Vegetables and wholegrain bread added fibre'],
  issues_ru: ['Мало воды в первой половине дня'],
  issues_en: ['Not enough water in the first half of the day'],
};

const localized = (lang: RecsLang, analysis: any) => analysis && ({
  ...analysis,
  meals: (analysis.meals as any[]).map((m) => ({
    ...m,
    positives: lang === 'en' ? m.positives_en : m.positives_ru,
    issues: lang === 'en' ? m.issues_en : m.issues_ru,
  })),
});

const AFTER_BREAKFAST = {
  score: 81,
  analysis: {
    summary_ru: 'Мария, завтрак получился по системе: омлет дал около 25 г белка, а овощи и цельнозерновой тост — клетчатку и сытость до обеда. Воды пока мало — примерно треть дневной нормы. На обед собери тарелку: 150 г запечённой рыбы или курицы, гречку и большой салат с ложкой оливкового масла.',
    summary_en: 'Maria, breakfast was right on plan: the omelette gave you about 25 g of protein, and the vegetables with wholegrain toast added fibre to keep you full until lunch. Water is still low — about a third of your daily target. For lunch, build the plate: 150 g of baked fish or chicken, buckwheat and a large salad with a spoon of olive oil.',
    meals: [BREAKFAST_MEAL],
    boost_potential: {
      achievable_today: 90,
      tips: [
        { points_gain: 6, action_ru: 'На обед — 150 г запечённой рыбы, 100 г гречки и салат из свежих овощей', action_en: 'For lunch — 150 g of baked fish, 100 g of buckwheat and a fresh vegetable salad' },
        { points_gain: 3, action_ru: 'До обеда выпей 2 стакана воды', action_en: 'Drink 2 glasses of water before lunch' },
      ],
    },
  },
};

const AFTER_LUNCH = {
  score: 72,
  analysis: {
    summary_ru: 'Мария, обед выбил день из баланса: паста со сливочным соусом дала много быстрых углеводов и жира, а белка в тарелке оказалось около 12 г. Завтрак при этом был собран хорошо — белок и овощи на месте. На ужин возьми 150 г запечённой рыбы и большую порцию овощей, без крупы и хлеба.',
    summary_en: 'Maria, lunch pulled the day off balance: pasta in a cream sauce brought a lot of fast carbs and fat, with only about 12 g of protein on the plate. Breakfast, on the other hand, was well built — protein and vegetables were in place. For dinner, have 150 g of baked fish and a large portion of vegetables, with no grains or bread.',
    meals: [
      BREAKFAST_MEAL,
      {
        meal_type: 'lunch', score: 58, estimated_calories: 690,
        positives_ru: ['Порция умеренная по размеру'],
        positives_en: ['The portion size was moderate'],
        issues_ru: ['Мало белка — около 12 г', 'В тарелке нет овощей'],
        issues_en: ['Low protein — about 12 g', 'No vegetables on the plate'],
        score_killers: [{
          points_lost: 9, food_ru: 'Паста со сливочным соусом', food_en: 'Pasta in cream sauce',
          swap_ru: 'паста из твёрдых сортов с томатным соусом и курицей',
          swap_en: 'durum wheat pasta with tomato sauce and chicken',
        }],
      },
    ],
    boost_potential: {
      achievable_today: 83,
      tips: [
        { points_gain: 8, action_ru: 'На ужин — 150 г запечённой рыбы и 250 г овощей на гриле', action_en: 'For dinner — 150 g of baked fish and 250 g of grilled vegetables' },
        { points_gain: 3, action_ru: 'До вечера выпей ещё 3 стакана воды', action_en: 'Drink 3 more glasses of water before the evening' },
      ],
    },
  },
};

const YESTERDAY: DemoDay = {
  score: 88,
  analyzedAt: '2026-12-23T18:42:00Z',
  analysis: {
    summary_ru: 'Мария, день прошёл по системе: белок был в каждом приёме пищи, овощи — в обед и ужин, а крупа осталась в первой половине дня. Воды получилось чуть меньше нормы. Сохрани этот шаблон тарелки на завтра и добавь стакан воды перед каждым приёмом пищи.',
    summary_en: 'Maria, the day went by the system: protein was in every meal, vegetables at lunch and dinner, and grains stayed in the first half of the day. Water came in slightly under target. Keep this plate template for tomorrow and add a glass of water before each meal.',
    meals: [
      { ...BREAKFAST_MEAL, score: 88 },
      {
        meal_type: 'dinner', score: 90, estimated_calories: 480,
        positives_ru: ['Рыба и овощи без крупы — лёгкий вечерний приём'],
        positives_en: ['Fish and vegetables with no grains — a light evening meal'],
        issues_ru: [], issues_en: [],
      },
    ],
    boost_potential: { achievable_today: 88, tips: [] },
  },
};

const DAYS = [
  { ru: 'Вчера, 23 декабря', en: 'Yesterday, 23 December' },
  { ru: 'Сегодня, 24 декабря', en: 'Today, 24 December' },
  { ru: 'Завтра, 25 декабря', en: 'Tomorrow, 25 December' },
];
const TODAY = 1;

const BREAKFAST_ITEMS: DemoItem[] = [
  { name: { ru: 'Омлет из 3 яиц с овощами', en: '3-egg omelette with vegetables' }, kcal: 310, photo: true },
  { name: { ru: 'Цельнозерновой тост', en: 'Wholegrain toast' }, kcal: 110 },
];
const CUCUMBER: DemoItem = { name: { ru: 'Огурец', en: 'Cucumber' }, kcal: 15 };
const LUNCH_ITEM: DemoItem = { name: { ru: 'Паста со сливочным соусом', en: 'Pasta in cream sauce' }, kcal: 690, photo: true };

type Upload = 'idle' | 'uploading' | 'saved';

const NutritionDemo = () => {
  const [lang, setLang] = useState<RecsLang>(() => {
    try { return localStorage.getItem('app_lang') === 'en' ? 'en' : 'ru'; } catch { return 'ru'; }
  });
  const en = lang === 'en';
  const t = (ru: string, enText: string) => (en ? enText : ru);

  const [dayIndex, setDayIndex] = useState(TODAY);
  const [today, setToday] = useState<DemoDay>(() => ({ ...AFTER_BREAKFAST, analyzedAt: new Date().toISOString() }));
  const [withLunch, setWithLunch] = useState(false);
  const [withCucumber, setWithCucumber] = useState(false);
  const [signal, setSignal] = useState<RecsSignal>('ready');
  const [upload, setUpload] = useState<Upload>('idle');
  const [busy, setBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [note, setNote] = useState('');

  const baselineRef = useRef<string | null>(null);
  const timers = useRef<number[]>([]);
  const dayRef = useRef(dayIndex);
  dayRef.current = dayIndex;
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => { timers.current.forEach(window.clearTimeout); }, []);
  // Убираем экран загрузки, как это делают страницы без основного приложения.
  useEffect(() => { (window as any).__appReady = true; document.getElementById('splash')?.classList.remove('show'); }, []);

  // Смена даты: как в дневнике — прежний разбор остаётся доступным, но не «новым».
  const changeDay = (next: number) => {
    setDayIndex(next);
    setSignal('idle');
    setSheetOpen(false);
    setMenuOpen(false);
    setNote('');
  };

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  const settle = (next: RecsSignal) => { if (dayRef.current === TODAY) setSignal(next); };

  /** Загрузка → анализ → результат (или сбой) на вымышленных данных. */
  const runScenario = useCallback((opts: { upload: boolean; fail?: boolean; voice?: boolean }) => {
    if (busy) return;
    timers.current.forEach(window.clearTimeout);
    timers.current = [];
    setBusy(true);
    setMenuOpen(false);
    setSheetOpen(false);
    setNote('');
    setDayIndex(TODAY);
    dayRef.current = TODAY;
    const nextWithLunch = opts.upload ? !withLunch : withLunch;
    const startAnalysis = () => {
      baselineRef.current = today.analyzedAt;
      setSignal('waiting');
      if (opts.voice) setVoiceOpen(true);
      later(() => {
        if (opts.fail) {
          settle('failed');
        } else {
          setToday({ ...(nextWithLunch ? AFTER_LUNCH : AFTER_BREAKFAST), analyzedAt: new Date().toISOString() });
          settle('ready');
        }
        setUpload('idle');
        setBusy(false);
      }, 4200);
    };
    if (opts.upload) {
      setWithCucumber(false);
      setSignal('idle');
      setUpload('uploading');
      if (!nextWithLunch) setWithLunch(false);
      later(() => {
        setWithLunch(nextWithLunch);
        setUpload('saved');
        startAnalysis();
      }, 1500);
    } else {
      startAnalysis();
    }
  }, [busy, today.analyzedAt, withLunch]);

  const smallEdit = () => {
    setMenuOpen(false);
    setWithCucumber(true);
    setNote(t(
      'Добавлен огурец (15 ккал). Правка небольшая — калории обновились, рекомендации остались прежними.',
      'A cucumber (15 kcal) was added. The edit is small — calories updated, the recommendations stay the same.',
    ));
  };

  const day: DemoDay = dayIndex === TODAY ? today : dayIndex === 0 ? YESTERDAY : { score: null, analyzedAt: null, analysis: null };
  const analysis = localized(lang, day.analysis);
  const phase = resolveRecsPhase({
    signal: dayIndex === TODAY ? signal : 'idle',
    hasResult: day.score != null,
    analyzedAt: day.analyzedAt,
    baselineAt: baselineRef.current,
  });
  const time = formatAnalyzedTime(day.analyzedAt);
  useRevealRecommendations(cardRef, phase, day.analyzedAt, voiceOpen || sheetOpen || menuOpen);

  const breakfast = withCucumber ? [...BREAKFAST_ITEMS, CUCUMBER] : BREAKFAST_ITEMS;
  const meals: { title: string; items: DemoItem[] }[] = dayIndex === TODAY
    ? [
        { title: t('Завтрак', 'Breakfast'), items: breakfast },
        ...(withLunch ? [{ title: t('Обед', 'Lunch'), items: [LUNCH_ITEM] }] : []),
      ]
    : dayIndex === 0
      ? [
          { title: t('Завтрак', 'Breakfast'), items: BREAKFAST_ITEMS },
          { title: t('Ужин', 'Dinner'), items: [{ name: { ru: 'Запечённая рыба с овощами', en: 'Baked fish with vegetables' }, kcal: 480, photo: true }] },
        ]
      : [];
  const totalKcal = meals.reduce((sum, m) => sum + m.items.reduce((s, i) => s + i.kcal, 0), 0);

  const openSheet = () => {
    setSignal((s) => (s === 'ready' ? 'idle' : s));
    setSheetOpen(true);
  };

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <Helmet>
        <title>{t('Демо: рекомендации после еды', 'Demo: recommendations after a meal')}</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <div
        className="mx-auto w-full max-w-md px-4"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 104px)',
        }}
      >
        <header className="flex items-center gap-3">
          <BrandMark className="h-8 w-8" />
          <div className="min-w-0 flex-1">
            <h1 className="text-base leading-5">{t('Дневник питания', 'Nutrition diary')}</h1>
            <p className="text-[11px] text-muted-foreground">{t('Демо · вымышленные данные', 'Demo · fictional data')}</p>
          </div>
          <div role="group" aria-label={t('Язык', 'Language')} className="flex rounded-xl border border-border p-0.5 text-xs font-bold">
            {(['ru', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
                className={`h-9 min-w-10 rounded-lg px-2 ${lang === code ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        <div className="mt-4 flex items-center justify-between rounded-2xl border border-border/40 bg-card px-1 py-1">
          <button type="button" aria-label={t('Предыдущий день', 'Previous day')} disabled={dayIndex === 0}
            onClick={() => changeDay(dayIndex - 1)} className="flex h-11 w-11 items-center justify-center rounded-xl disabled:opacity-30">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <p data-testid="demo-day" className="text-sm font-bold">{DAYS[dayIndex][lang]}</p>
          <button type="button" aria-label={t('Следующий день', 'Next day')} disabled={dayIndex === DAYS.length - 1}
            onClick={() => changeDay(dayIndex + 1)} className="flex h-11 w-11 items-center justify-center rounded-xl disabled:opacity-30">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-border/40 bg-card p-3.5">
            <p className="text-[11px] text-muted-foreground">{t('Калории', 'Calories')}</p>
            <p data-testid="demo-kcal" className="mt-0.5 text-xl font-bold">{totalKcal} <span className="text-xs font-normal text-muted-foreground">/ 1850</span></p>
          </div>
          <div className="rounded-2xl border border-border/40 bg-card p-3.5">
            <p className="text-[11px] text-muted-foreground">{t('Оценка дня', 'Day score')}</p>
            <p className="mt-0.5 text-xl font-bold">{day.score != null ? `${day.score}%` : '—'}</p>
          </div>
        </div>

        <div className="mt-3">
          <RecommendationsResult
            ref={cardRef}
            phase={phase}
            lang={lang}
            score={day.score}
            lead={pickRecommendationLead(analysis, lang)}
            analyzedTime={time}
            hasResult={day.score != null}
            onRead={openSheet}
            onRecalculate={dayIndex === TODAY ? () => runScenario({ upload: false }) : undefined}
            recalculating={busy}
          />
        </div>

        {note && (
          <p role="status" data-testid="demo-note" className="mt-3 rounded-2xl border border-border/40 bg-secondary/40 p-3 text-xs leading-5 text-muted-foreground">
            {note}
          </p>
        )}

        <div className="mt-3 space-y-2.5">
          {meals.length === 0 && (
            <p className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
              {t('За этот день еды пока нет — рекомендаций тоже нет.', 'No food for this day yet — so no recommendations either.')}
            </p>
          )}
          {meals.map((meal) => (
            <div key={meal.title} className="rounded-2xl border border-border/40 bg-card p-3.5">
              <p className="text-sm font-bold">{meal.title}</p>
              <ul className="mt-2 space-y-2">
                {meal.items.map((item) => (
                  <li key={item.name.en} className="flex items-center gap-3 text-sm">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/60 text-muted-foreground" aria-hidden="true">
                      {item.photo ? <Camera className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0 flex-1">{item.name[lang]}</span>
                    <span className="text-xs text-muted-foreground">{item.kcal} kcal</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {dayIndex === TODAY && upload !== 'idle' && (
            <div role="status" data-testid="demo-upload" data-state={upload} className="flex items-center gap-3 rounded-2xl border border-border/40 bg-card p-3.5 text-sm">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/60">
                {upload === 'uploading' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              </span>
              {upload === 'uploading' ? t('Загружаю фото…', 'Uploading the photo…') : t('Фото сохранено', 'Photo saved')}
            </div>
          )}
        </div>

        <p className="mt-5 text-center text-[11px] leading-5 text-muted-foreground">
          {t(
            'Страница ничего не сохраняет и не отправляет: имя, блюда и тексты вымышлены.',
            'This page saves and sends nothing: the name, meals and texts are fictional.',
          )}
        </p>
      </div>

      {/* Панель сценариев демо */}
      <div
        className="fixed inset-x-0 bottom-0 z-[90] border-t border-border/40 bg-background/95 backdrop-blur"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)' }}
      >
        <div className="relative mx-auto flex w-full max-w-md items-center gap-2 px-4 pt-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => runScenario({ upload: true })}
            className="flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            <span className="truncate">{busy ? t('Сценарий идёт…', 'Scenario running…') : t('Повторить сценарий', 'Replay the scenario')}</span>
          </button>
          <button
            type="button"
            aria-label={t('Другие сценарии', 'More scenarios')}
            aria-expanded={menuOpen}
            disabled={busy}
            onClick={() => setMenuOpen((v) => !v)}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border disabled:opacity-50"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
                className="absolute bottom-full left-4 right-4 mb-2 overflow-hidden rounded-2xl border border-border bg-card shadow-xl"
              >
                {[
                  { label: t('Небольшая правка без нового анализа', 'Small edit with no new review'), run: smallEdit },
                  { label: t('Сбой анализа', 'Review failure'), run: () => runScenario({ upload: true, fail: true }) },
                  { label: t('Голосовой ввод во время анализа', 'Voice input during the review'), run: () => runScenario({ upload: true, voice: true }) },
                ].map((item) => (
                  <button key={item.label} type="button" onClick={item.run}
                    className="block min-h-12 w-full border-b border-border/40 px-4 py-3 text-left text-sm font-semibold last:border-b-0 active:bg-secondary/50">
                    {item.label}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Макет окна голосового ввода: микрофон не используется */}
      <AnimatePresence>
        {voiceOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex items-end justify-center bg-scrim/50">
            <motion.div role="dialog" aria-modal="true" aria-label={t('Голосовой ввод', 'Voice input')} data-testid="demo-voice"
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 32, stiffness: 340 }}
              className="w-full max-w-md rounded-t-3xl border border-b-0 border-border/40 bg-card px-5 pt-4"
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold">{t('Расскажите, что на фото', 'Tell us what is on the photo')}</p>
                <button type="button" aria-label={t('Закрыть голосовой ввод', 'Close voice input')} onClick={() => setVoiceOpen(false)}
                  className="-mr-1.5 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="my-5 flex flex-col items-center gap-3 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/15"><Mic className="h-6 w-6 text-primary" /></span>
                <p className="text-xs leading-5 text-muted-foreground">
                  {t(
                    'Макет: микрофон не включается. Пока окно открыто, разбор идёт под ним и страницу не двигает.',
                    'Mock-up: the microphone stays off. While this window is open, the review runs underneath and does not move the page.',
                  )}
                </p>
              </div>
              <button type="button" onClick={() => setVoiceOpen(false)} className="h-12 w-full rounded-xl bg-primary text-sm font-bold text-primary-foreground">
                {t('Готово', 'Done')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <RecommendationsSheet
        open={sheetOpen && day.score != null}
        lang={lang}
        onClose={() => setSheetOpen(false)}
        subtitle={time ? `${t('Разбор в', 'Review at')} ${time} · ${DAYS[dayIndex][lang]}` : undefined}
      >
        <RecommendationsBody variant="reading" analysis={analysis} lang={lang} aiScore={day.score} isOverridden={false} />
      </RecommendationsSheet>
    </div>
  );
};

export default NutritionDemo;
