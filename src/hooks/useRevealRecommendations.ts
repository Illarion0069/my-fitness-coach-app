import { useEffect, useRef, type RefObject } from 'react';
import type { RecsPhase } from '@/lib/recommendationsView';

/**
 * Один раз подводит экран к карточке рекомендаций, когда начался разбор или
 * появился свежий результат. Пока открыто другое окно (голосовой ввод, выбор
 * приёма пищи, правка блюда), ждёт и не дёргает страницу.
 */
export function useRevealRecommendations(
  cardRef: RefObject<HTMLElement>,
  phase: RecsPhase,
  stamp: string | null | undefined,
  blocked: boolean,
) {
  const revealed = useRef<string>('');
  useEffect(() => {
    if (phase !== 'waiting' && phase !== 'fresh') return;
    if (blocked) return;
    const key = `${phase}:${stamp ?? ''}`;
    if (revealed.current === key) return;
    revealed.current = key;
    const el = cardRef.current;
    if (!el || typeof el.scrollIntoView !== 'function') return;
    const rect = el.getBoundingClientRect();
    const viewport = window.innerHeight || document.documentElement.clientHeight;
    if (rect.top >= 0 && rect.bottom <= viewport - 96) return;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
  }, [cardRef, phase, stamp, blocked]);
}
