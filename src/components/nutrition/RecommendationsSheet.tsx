import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { RecsLang } from '@/lib/recommendationsView';

interface Props {
  open: boolean;
  lang: RecsLang;
  onClose: () => void;
  /** Подпись под заголовком: время разбора и дата. */
  subtitle?: string;
  children: ReactNode;
}

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

/** Нижнее окно для спокойного чтения полного текста рекомендаций. */
const RecommendationsSheet = ({ open, lang, onClose, subtitle, children }: Props) => {
  const en = lang === 'en';
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const focus = window.setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 50);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(focus);
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={(e) => { e.stopPropagation(); onClose(); }}
          onTouchStart={stop} onTouchMove={stop} onTouchEnd={stop} onPointerDown={stop}
          className="fixed inset-0 z-[200] flex items-end justify-center bg-scrim/50"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="recs-sheet-title"
            data-testid="recs-sheet"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 340 }}
            onClick={stop}
            className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-b-0 border-border/40 bg-card shadow-2xl"
          >
            <div className="shrink-0 border-b border-border/30 px-5 pb-3 pt-2.5">
              <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-border" aria-hidden="true" />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 id="recs-sheet-title" className="text-lg leading-6 text-foreground">
                    {en ? 'Recommendations' : 'Рекомендации'}
                  </h2>
                  {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
                </div>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={onClose}
                  aria-label={en ? 'Close' : 'Закрыть'}
                  className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary/60"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div data-testid="recs-sheet-scroll" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
              {children}
            </div>
            <div
              className="shrink-0 border-t border-border/30 bg-card px-5 pt-3"
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
            >
              <button
                type="button"
                onClick={onClose}
                className="h-12 w-full rounded-xl bg-primary text-sm font-bold text-primary-foreground active:scale-[0.99]"
              >
                {en ? 'Got it' : 'Понятно'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};

export default RecommendationsSheet;
