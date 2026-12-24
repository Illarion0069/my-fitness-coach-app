import { cleanRecommendationSummary, type RecsLang } from '@/lib/recommendationsView';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { nutritionList, nutritionText, nutritionTranslationSlots } from '../../../supabase/functions/_shared/nutritionLanguage';

interface Props {
  analysis: any;
  lang: RecsLang;
  aiScore: number | null | undefined;
  isOverridden: boolean;
  overrideNote?: string | null;
  /** compact — плотный вид в раскрывающемся блоке; reading — крупный текст для чтения. */
  variant?: 'compact' | 'reading';
  userId?: string;
  logDate?: string;
}

const mealLabel = (type: string, en: boolean) =>
  type === 'breakfast' ? (en ? 'Breakfast' : 'Завтрак')
    : type === 'lunch' ? (en ? 'Lunch' : 'Обед')
    : type === 'dinner' ? (en ? 'Dinner' : 'Ужин')
    : (en ? 'Snack' : 'Перекус');

/** Полный исходный текст рекомендаций за день: итог, разбор приёмов пищи, шаги. */
const RecommendationsBody = ({ analysis: original, lang, aiScore, isOverridden, overrideNote, variant = 'compact', userId, logDate }: Props) => {
  const needsTranslation = nutritionTranslationSlots(original, lang).length > 0;
  const translation = useQuery({
    queryKey: ['nutrition-language', userId, logDate, lang, original],
    enabled: !!userId && !!logDate && needsTranslation,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('analyze-nutrition', {
        body: { action: 'localize', user_id: userId, log_date: logDate, lang },
      });
      if (error) throw error;
      return data.analysis;
    },
  });
  const analysis = translation.data ?? original;
  const en = lang === 'en';
  const reading = variant === 'reading';
  const summary = cleanRecommendationSummary(analysis, lang);
  const meals = Array.isArray(analysis?.meals) ? (analysis.meals as any[]) : [];
  const bp = analysis?.boost_potential as any;
  const tips = Array.isArray(bp?.tips) ? (bp.tips as any[]) : [];
  const current = aiScore ?? 0;
  const target = Math.max(current, Math.min(95, Number(bp?.achievable_today) || current));
  const delta = target - current;
  const heading = 'text-[11px] font-bold uppercase tracking-wider text-muted-foreground';

  return (
    <div className={reading ? 'space-y-5' : 'space-y-2'}>
      {needsTranslation && userId && !translation.data && (
        <p role="status" className="text-sm text-muted-foreground">
          {translation.isError
            ? (en ? 'Translation could not be loaded.' : 'Не удалось загрузить перевод.')
            : (en ? 'Preparing recommendations in English…' : 'Готовлю рекомендации на русском…')}
          {translation.isError && <button type="button" className="ml-2 underline" onClick={() => translation.refetch()}>{en ? 'Try again' : 'Повторить'}</button>}
        </p>
      )}
      {isOverridden && overrideNote && (
        <p className={`${reading ? 'text-sm leading-6' : 'text-[11px] leading-relaxed'} text-foreground/80 italic`}>✏️ {overrideNote}</p>
      )}
      {summary && (
        <p
          data-testid="recs-summary"
          className={reading ? 'text-base leading-7 text-foreground' : 'text-[11px] text-muted-foreground leading-relaxed'}
        >
          {summary}
        </p>
      )}
      {meals.length > 0 && (
        <div className={reading ? 'space-y-2.5' : 'space-y-1.5'}>
          {reading && <p className={heading}>{en ? 'Meal by meal' : 'По приёмам пищи'}</p>}
          {meals.map((m: any, i: number) => {
            const mealScore = m.score as number;
            const scoreColor = mealScore >= 75 ? 'text-success' : mealScore >= 50 ? 'text-warning' : 'text-destructive';
            const killers = Array.isArray(m.score_killers) ? m.score_killers : [];
            const positives = nutritionList(m, 'positives', lang);
            const issues = nutritionList(m, 'issues', lang);
            return (
              <div key={i} className={reading ? 'rounded-2xl border border-border/50 bg-background/60 p-3.5 text-sm leading-6' : 'text-[10px]'}>
                <div className={`flex items-center ${reading ? 'gap-2 mb-1' : 'gap-1.5'}`}>
                  <span className={reading ? 'font-bold text-foreground' : 'font-semibold text-foreground/80'}>{mealLabel(m.meal_type, en)}</span>
                  <span className={`font-bold ${scoreColor}`}>{mealScore}/100</span>
                  {m.estimated_calories > 0 && (
                    <span className={reading ? 'text-muted-foreground' : 'text-muted-foreground/60'}>· {Math.round(m.estimated_calories)} {en ? 'kcal' : 'ккал'}</span>
                  )}
                </div>
                {reading ? (
                  <>
                    {positives.map((p, pi) => <p key={`p${pi}`} className="text-success">✓ {p}</p>)}
                    {issues.map((p, pi) => <p key={`i${pi}`} className="text-destructive">✗ {p}</p>)}
                  </>
                ) : (
                  <>
                    {positives.length > 0 && <p className="text-success/80 ml-2">✓ {positives.join(', ')}</p>}
                    {issues.length > 0 && <p className="text-destructive/80 ml-2">✗ {issues.join(', ')}</p>}
                  </>
                )}
                {killers.length > 0 && (
                  <div className={reading ? 'mt-1.5 space-y-1' : 'ml-2 mt-0.5 space-y-0.5'}>
                    {killers.map((k: any, ki: number) => (
                      <div key={ki} className={`flex items-start ${reading ? 'gap-2' : 'gap-1 text-[10px]'}`}>
                        <span className="text-caution font-bold whitespace-nowrap">−{k.points_lost || 0}</span>
                        <span className="text-muted-foreground">
                          <span className={reading ? 'text-foreground/80' : 'text-foreground/70'}>{nutritionText(k, 'food', lang)}</span>
                          {' → '}
                          <span className={reading ? 'text-success' : 'text-success/90'}>{nutritionText(k, 'swap', lang)}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {tips.length > 0 && delta > 0 && (
        <div className={`border border-primary/30 bg-primary/10 ${reading ? 'rounded-2xl p-3.5' : 'rounded-lg p-2.5'}`}>
          <div className={`flex items-center justify-between ${reading ? 'mb-2' : 'mb-1.5'}`}>
            <span className={`font-bold text-primary uppercase tracking-wider ${reading ? 'text-[11px]' : 'text-[10px]'}`}>
              🎯 {en ? 'How to boost today' : 'Как добрать сегодня'}
            </span>
            <span className={`font-bold ${reading ? 'text-xs' : 'text-[10px]'}`}>
              <span className="text-muted-foreground">{current}</span>
              <span className="text-primary"> → {target}%</span>
              <span className="text-success ml-1">+{delta}</span>
            </span>
          </div>
          <div className={reading ? 'space-y-1.5' : 'space-y-1'}>
            {tips.slice(0, 3).map((t: any, ti: number) => (
              <div key={ti} className={`flex items-start ${reading ? 'gap-2 text-sm leading-6' : 'gap-1.5 text-[10px]'}`}>
                <span className="text-success font-bold whitespace-nowrap">+{t.points_gain || 0}</span>
                <span className={reading ? 'text-foreground' : 'text-foreground/85'}>{nutritionText(t, 'action', lang)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {isOverridden && aiScore != null && (
        <p className={`${reading ? 'text-xs' : 'text-[10px]'} text-muted-foreground/60`}>{en ? 'AI' : 'ИИ'}: {aiScore}%</p>
      )}
    </div>
  );
};

export default RecommendationsBody;
