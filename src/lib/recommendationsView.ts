/**
 * Чистые правила показа рекомендаций после еды: что считать свежим результатом,
 * какую мысль вынести на карточку и как подписать время разбора.
 * Здесь нет запросов и расчётов питания — только представление готового текста.
 */
import { nutritionText, nutritionList } from '../../supabase/functions/_shared/nutritionLanguage';

/** Что сообщил процесс анализа в текущем просмотре дня. */
export type RecsSignal = 'idle' | 'waiting' | 'ready' | 'failed';
/** Что показывает карточка рекомендаций. */
export type RecsPhase = 'none' | 'waiting' | 'fresh' | 'seen' | 'failed';
export type RecsLang = 'en' | 'ru';

const FAILED_TEXT = /Не удалось обработать|Failed to process/i;

export const isFailedRecommendation = (text: unknown): boolean =>
  typeof text === 'string' && FAILED_TEXT.test(text);

interface PhaseInput {
  signal: RecsSignal;
  /** Есть ли за этот день сохранённый разбор с оценкой. */
  hasResult: boolean;
  /** Время сохранённого разбора. */
  analyzedAt?: string | null;
  /** Время разбора, который был на экране до запуска нового анализа. */
  baselineAt?: string | null;
  /** Сохранённый текст — сообщение о сбое, а не рекомендации. */
  resultFailed?: boolean;
}

/**
 * «Новым» результат считается только когда анализ завершился в этом просмотре
 * и сохранённый разбор действительно сменился. Прежний текст новым не называем.
 */
export function resolveRecsPhase({ signal, hasResult, analyzedAt, baselineAt, resultFailed }: PhaseInput): RecsPhase {
  if (signal === 'waiting') return 'waiting';
  if (signal === 'failed' || resultFailed) return 'failed';
  if (!hasResult) return 'none';
  if (signal === 'ready' && (analyzedAt ?? null) !== (baselineAt ?? null)) return 'fresh';
  return 'seen';
}

/** Итоговый текст на языке интерфейса; сырой JSON и обёртки не показываем. */
export function cleanRecommendationSummary(analysis: any, lang: RecsLang): string {
  const text = nutritionText(analysis, 'summary', lang);
  if (typeof text !== 'string') return '';
  const trimmed = text.trim();
  if (!trimmed || trimmed.startsWith('{') || trimmed.startsWith('```')) return '';
  return trimmed;
}

/** Делит текст на предложения, не разрывая «ч. л.», «т. д.» и десятичные числа. */
export function splitSentences(text: string): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const parts: string[] = [];
  const boundary = /[.!?…]+["»”)]*\s+(?=[«"“(]?[A-ZА-ЯЁ])/gu;
  let from = 0;
  let match: RegExpExecArray | null;
  while ((match = boundary.exec(normalized)) !== null) {
    parts.push(normalized.slice(from, match.index + match[0].length).trim());
    from = match.index + match[0].length;
  }
  const tail = normalized.slice(from).trim();
  if (tail) parts.push(tail);
  return parts;
}

/**
 * Первая содержательная мысль исходного текста — дословно, без пересказа.
 * Слишком короткое вступление («Анна, привет!») дополняется следующим предложением.
 */
export function leadThought(text: string, minLength = 40): { lead: string; hasMore: boolean } {
  const sentences = splitSentences(text);
  if (sentences.length === 0) return { lead: '', hasMore: false };
  let lead = sentences[0];
  let used = 1;
  while (lead.length < minLength && used < sentences.length) {
    lead = `${lead} ${sentences[used]}`;
    used += 1;
  }
  return { lead, hasMore: used < sentences.length };
}

/** Что вынести на карточку: мысль из итога, иначе первый совет или замечание разбора. */
export function pickRecommendationLead(analysis: any, lang: RecsLang): string {
  const summary = cleanRecommendationSummary(analysis, lang);
  if (summary && !isFailedRecommendation(summary)) return leadThought(summary).lead;
  const tip = analysis?.boost_potential?.tips?.[0];
  const tipText = tip && nutritionText(tip, 'action', lang);
  if (typeof tipText === 'string' && tipText.trim()) return tipText.trim();
  for (const meal of Array.isArray(analysis?.meals) ? analysis.meals : []) {
    const note = nutritionList(meal, 'issues', lang)[0] || nutritionList(meal, 'positives', lang)[0];
    if (typeof note === 'string' && note.trim()) return note.trim();
  }
  return '';
}

/** Время разбора по Кипру, например «14:32». */
export function formatAnalyzedTime(analyzedAt: string | null | undefined): string {
  if (!analyzedAt) return '';
  const at = new Date(analyzedAt);
  if (Number.isNaN(at.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Nicosia',
  }).format(at);
}
