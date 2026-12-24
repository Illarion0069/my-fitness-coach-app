import { useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Sparkles, X } from 'lucide-react';

export type RecsNoticeState = 'idle' | 'waiting' | 'ready';

interface Props {
  state: RecsNoticeState;
  lang: 'en' | 'ru';
  onRead: () => void;
  onDismiss: () => void;
}

/**
 * Заметная плашка над нижним меню: пока еда анализируется, просит подождать,
 * а когда разбор готов — зовёт прочитать рекомендации. Остаётся на экране,
 * пока клиент не откроет рекомендации или не закроет её сам.
 */
const RecommendationsNotice = ({ state, lang, onRead, onDismiss }: Props) => {
  const en = lang === 'en';
  // Пока плашка исчезает, показываем её последнее содержимое, а не чужое.
  const shown = useRef<RecsNoticeState>(state);
  if (state !== 'idle') shown.current = state;
  return (
    <AnimatePresence>
      {state !== 'idle' && (
        <motion.div
          role="status"
          aria-live="polite"
          data-testid="recs-notice"
          data-state={shown.current}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="fixed left-4 right-[5.5rem] z-[92] max-w-md md:right-4 md:mx-auto"
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 72px)' }}
        >
          {shown.current === 'waiting' ? (
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-lg">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground">
                  {en ? 'Preparing your recommendations…' : 'Готовлю рекомендации…'}
                </p>
                <p className="text-[11px] leading-snug text-muted-foreground">
                  {en
                    ? 'Stay here for a moment — I am reviewing your meal'
                    : 'Подождите немного, не уходите — разбираю ваш приём пищи'}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-2xl bg-primary p-2 pl-3 text-primary-foreground shadow-lg">
              <button type="button" onClick={onRead} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <Sparkles className="h-5 w-5 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold">
                    {en ? 'Your recommendations are ready' : 'Рекомендации готовы'}
                  </span>
                  <span className="block text-[11px] leading-snug opacity-80">
                    {en ? 'Read the review of your meals' : 'Прочитайте разбор вашего питания'}
                  </span>
                </span>
                <span className="shrink-0 rounded-xl bg-primary-foreground px-3 py-2 text-xs font-bold text-primary">
                  {en ? 'Read' : 'Прочитать'}
                </span>
              </button>
              <button
                type="button"
                onClick={onDismiss}
                aria-label={en ? 'Close' : 'Закрыть'}
                className="shrink-0 rounded-full p-1.5 opacity-80 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default RecommendationsNotice;
