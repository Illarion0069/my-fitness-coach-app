import { forwardRef, type ReactNode } from 'react';
import { AlertCircle, BookOpen, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import type { RecsLang, RecsPhase } from '@/lib/recommendationsView';

interface Props {
  phase: RecsPhase;
  lang: RecsLang;
  /** Оценка дня — задаёт спокойный оттенок карточки. */
  score?: number | null;
  /** Первая мысль исходной рекомендации. */
  lead: string;
  /** Время сохранённого разбора, «14:32». */
  analyzedTime?: string;
  /** Есть ли сохранённый разбор, который можно открыть. */
  hasResult: boolean;
  onRead: () => void;
  /** Пересчёт; без него кнопки пересчёта нет. */
  onRecalculate?: () => void;
  recalculating?: boolean;
  /** Одноразовая микро-подсказка рядом с кнопкой чтения. */
  hint?: ReactNode;
}

/**
 * Единственный блок рекомендаций в дневнике клиента: короткий честный статус,
 * пока идёт разбор; затем сама первая мысль и кнопка чтения полного текста.
 */
const RecommendationsResult = forwardRef<HTMLDivElement, Props>(({
  phase, lang, score, lead, analyzedTime, hasResult, onRead, onRecalculate, recalculating = false, hint,
}, ref) => {
  if (phase === 'none') return null;
  const en = lang === 'en';
  const fresh = phase === 'fresh';
  const tint = phase === 'waiting' || phase === 'failed' || score == null ? 'bg-card'
    : score >= 75 ? 'bg-success/5' : score >= 50 ? 'bg-warning/5' : 'bg-destructive/5';
  const earlier = analyzedTime
    ? (en ? `Open the earlier review (${analyzedTime})` : `Открыть прежний разбор (${analyzedTime})`)
    : (en ? 'Open the earlier review' : 'Открыть прежний разбор');

  const recalcButton = onRecalculate && (
    <button
      type="button"
      aria-label={en ? 'Recalculate' : 'Пересчитать'}
      disabled={recalculating}
      onClick={onRecalculate}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/60 text-muted-foreground transition active:scale-95 disabled:opacity-50"
    >
      <RefreshCw className={`h-4 w-4 ${recalculating ? 'animate-spin' : ''}`} />
    </button>
  );

  return (
    <div
      ref={ref}
      data-testid="recs-card"
      data-phase={phase}
      className={`scroll-mt-24 rounded-2xl border p-4 ${tint} ${fresh ? 'border-primary ring-2 ring-primary/25' : 'border-border/40'}`}
    >
      {phase === 'waiting' && (
        <div role="status" aria-live="polite" className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-foreground">
              {en ? 'Reviewing your meal' : 'Разбираю ваш приём пищи'}
            </p>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
              {en
                ? 'Your recommendations will appear right here as soon as the review is ready.'
                : 'Рекомендации появятся прямо здесь, как только разбор будет готов.'}
            </p>
            {hasResult && (
              <button type="button" onClick={onRead} className="mt-2 text-xs font-semibold text-foreground underline underline-offset-4">
                {earlier}
              </button>
            )}
          </div>
        </div>
      )}

      {phase === 'failed' && (
        <div role="status" aria-live="polite" className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning/15">
            <AlertCircle className="h-4 w-4 text-warning" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-foreground">
              {en ? 'Recommendations were not updated' : 'Рекомендации не обновились'}
            </p>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
              {en
                ? 'The review did not finish. Your food is saved — try again a little later.'
                : 'Разбор не завершился. Еда сохранена — попробуйте ещё раз чуть позже.'}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              {onRecalculate && (
                <button
                  type="button"
                  disabled={recalculating}
                  onClick={onRecalculate}
                  className="rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground active:scale-[0.98] disabled:opacity-50"
                >
                  {en ? 'Try again' : 'Повторить'}
                </button>
              )}
              {hasResult && (
                <button type="button" onClick={onRead} className="text-xs font-semibold text-foreground underline underline-offset-4">
                  {earlier}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {(phase === 'fresh' || phase === 'seen') && (
        <>
          <div className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-sm font-bold text-foreground">{en ? 'Recommendations' : 'Рекомендации'}</span>
                {fresh && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                    {en ? 'New' : 'Новые'}
                  </span>
                )}
              </div>
              {analyzedTime && (
                <p className="text-[11px] leading-4 text-muted-foreground">
                  {en ? `review at ${analyzedTime}` : `разбор в ${analyzedTime}`}
                </p>
              )}
            </div>
            {recalcButton}
          </div>
          {lead && (
            <p
              data-testid="recs-lead"
              className={fresh
                ? 'mt-3 text-[15px] leading-6 text-foreground line-clamp-6'
                : 'mt-2.5 text-[13px] leading-5 text-muted-foreground line-clamp-2'}
            >
              {lead}
            </p>
          )}
          <div className="relative mt-3">
            <button
              type="button"
              onClick={onRead}
              className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold transition active:scale-[0.99] ${
                fresh ? 'bg-primary text-primary-foreground' : 'border border-border bg-background/70 text-foreground'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              {en ? 'Read recommendations' : 'Читать рекомендации'}
            </button>
            {hint}
          </div>
        </>
      )}
    </div>
  );
});

RecommendationsResult.displayName = 'RecommendationsResult';

export default RecommendationsResult;
