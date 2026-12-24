import { describe, expect, it } from 'vitest';
import {
  cleanRecommendationSummary, formatAnalyzedTime, leadThought, pickRecommendationLead, resolveRecsPhase,
} from './recommendationsView';

describe('recommendation freshness', () => {
  it('shows a compact wait while the analysis runs, even over an older result', () => {
    expect(resolveRecsPhase({ signal: 'waiting', hasResult: true, analyzedAt: 'a' })).toBe('waiting');
  });
  it('marks the result new only when a finished analysis replaced the saved one', () => {
    expect(resolveRecsPhase({ signal: 'ready', hasResult: true, analyzedAt: 'b', baselineAt: 'a' })).toBe('fresh');
    expect(resolveRecsPhase({ signal: 'ready', hasResult: true, analyzedAt: 'b', baselineAt: null })).toBe('fresh');
  });
  it('never presents an unchanged older result as new', () => {
    expect(resolveRecsPhase({ signal: 'ready', hasResult: true, analyzedAt: 'a', baselineAt: 'a' })).toBe('seen');
  });
  it('keeps earlier advice readable but not new after a small edit, a date or a user change', () => {
    expect(resolveRecsPhase({ signal: 'idle', hasResult: true, analyzedAt: 'a' })).toBe('seen');
  });
  it('shows nothing when the day has no analysis', () => {
    expect(resolveRecsPhase({ signal: 'idle', hasResult: false })).toBe('none');
    expect(resolveRecsPhase({ signal: 'ready', hasResult: false })).toBe('none');
  });
  it('reports a failure instead of advice', () => {
    expect(resolveRecsPhase({ signal: 'failed', hasResult: true, analyzedAt: 'a' })).toBe('failed');
    expect(resolveRecsPhase({ signal: 'idle', hasResult: true, resultFailed: true })).toBe('failed');
  });
});

describe('first thought of the client recommendation', () => {
  const ru = 'Мария, завтрак получился сбалансированным: был белок и овощи. На обед добавь 150 г. рыбы и 1 ч. л. масла. Воды пока мало.';
  it('quotes the first sentence word for word', () => {
    expect(leadThought(ru)).toEqual({
      lead: 'Мария, завтрак получился сбалансированным: был белок и овощи.',
      hasMore: true,
    });
  });
  it('does not break on abbreviations or decimals', () => {
    expect(leadThought('Maria, you drank 1.5 l of water and had 1 tsp. of oil today. Keep it.').lead)
      .toBe('Maria, you drank 1.5 l of water and had 1 tsp. of oil today.');
  });
  it('extends a greeting that says nothing yet', () => {
    expect(leadThought('Мария, отлично! Белок был в каждом приёме пищи. Дальше — вода.').lead)
      .toBe('Мария, отлично! Белок был в каждом приёме пищи.');
  });
  it('returns the whole text when it is a single thought', () => {
    expect(leadThought('Одна мысль без точки')).toEqual({ lead: 'Одна мысль без точки', hasMore: false });
  });
  it('uses the interface language and ignores raw JSON', () => {
    const analysis = { summary_ru: 'Мария, день по системе.', summary_en: 'Maria, the day is on track.' };
    expect(cleanRecommendationSummary(analysis, 'en')).toBe('Maria, the day is on track.');
    expect(cleanRecommendationSummary({ summary_ru: '{"meals":[]}' }, 'ru')).toBe('');
  });
  it('falls back to the first tip when there is no summary', () => {
    const analysis = { summary_ru: '```json', boost_potential: { tips: [{ action_ru: 'На ужин — рыба и овощи' }] } };
    expect(pickRecommendationLead(analysis, 'ru')).toBe('На ужин — рыба и овощи');
  });
});

describe('analysis time', () => {
  it('is shown in Cyprus time', () => {
    expect(formatAnalyzedTime('2026-12-24T12:32:00Z')).toBe('14:32');
    expect(formatAnalyzedTime(null)).toBe('');
  });
});
