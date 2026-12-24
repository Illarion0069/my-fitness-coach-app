import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RecommendationsBody from '@/components/nutrition/RecommendationsBody';
import { nutritionList, nutritionText, nutritionTranslationSlots, applyNutritionTranslations } from '../../supabase/functions/_shared/nutritionLanguage';
import { cleanRecommendationSummary, pickRecommendationLead } from '@/lib/recommendationsView';

const analysis = {
  summary_ru: 'Мария, хороший завтрак.', summary_en: 'Maria, a good breakfast.',
  meals: [{ meal_type: 'breakfast', score: 82, estimated_calories: 413,
    positives: ['Good protein baseline'], issues: ['Fat content is high'],
    positives_ru: ['Хорошая белковая база'], positives_en: ['Good protein baseline'],
    issues_ru: ['Много жира'], issues_en: ['Fat content is high'],
    score_killers: [{ food: 'Omelette & salad oil', food_ru: 'Омлет и масло в салате', food_en: 'Omelette & salad oil', points_lost: 6,
      swap_ru: 'Используй меньше масла', swap_en: 'Use less oil' }],
  }],
};

describe('recommendations follow the selected language', () => {
  it.each(['ru', 'en'] as const)('uses only %s meal feedback and food names, including after switching', lang => {
    const client = new QueryClient();
    const view = render(<QueryClientProvider client={client}><RecommendationsBody analysis={analysis} lang={lang} aiScore={82} isOverridden={false} variant="reading" /></QueryClientProvider>);
    expect(screen.getByText(lang === 'ru' ? '✓ Хорошая белковая база' : '✓ Good protein baseline')).toBeInTheDocument();
    expect(screen.getByText(lang === 'ru' ? 'Омлет и масло в салате' : 'Omelette & salad oil')).toBeInTheDocument();
    if (lang === 'ru') expect(view.container.textContent).not.toMatch(/[a-z]{2,}/i);
    else expect(view.container.textContent).not.toMatch(/[А-Яа-яЁё]/);
    const other = lang === 'ru' ? 'en' : 'ru';
    view.rerender(<QueryClientProvider client={client}><RecommendationsBody analysis={analysis} lang={other} aiScore={82} isOverridden={false} variant="reading" /></QueryClientProvider>);
    expect(screen.getByText(other === 'ru' ? '✓ Хорошая белковая база' : '✓ Good protein baseline')).toBeInTheDocument();
  });
  it('never falls back to the opposite language in summary, lead, arrays or swaps', () => {
    expect(cleanRecommendationSummary({ summary_en: 'English only' }, 'ru')).toBe('');
    expect(pickRecommendationLead({ meals: [{ issues: ['English only'] }] }, 'ru')).toBe('');
    expect(nutritionText({ swap_en: 'English only' }, 'swap', 'ru')).toBe('');
    expect(nutritionList({ positives: ['English only', 'Русский текст'] }, 'positives', 'ru')).toEqual(['Русский текст']);
  });
  it('translates legacy feedback without changing any scores, amounts or source text', () => {
    const old = { summary_ru: 'Мария, хороший день.', meals: [{ score: 82, estimated_calories: 413, positives: ['Good protein baseline'], issues: [], score_killers: [{ food: 'Omelette', points_lost: 6, swap_ru: 'Меньше масла' }] }] };
    const slots = nutritionTranslationSlots(old, 'ru');
    expect(slots.map(s => s.text)).toEqual([['Good protein baseline'], 'Omelette']);
    const result = applyNutritionTranslations(old, slots, [['Хорошая белковая база'], 'Омлет'], 'ru');
    expect(result.meals[0].score).toBe(82);
    expect(result.meals[0].estimated_calories).toBe(413);
    expect(result.meals[0].score_killers[0].points_lost).toBe(6);
    expect(old.meals[0].positives).toEqual(['Good protein baseline']);
    expect(nutritionTranslationSlots(result, 'ru')).toEqual([]);
  });
  it('rejects incomplete or wrong-language translations', () => {
    const old = { meals: [{ positives: ['Protein'] }] };
    const slots = nutritionTranslationSlots(old, 'ru');
    expect(() => applyNutritionTranslations(old, slots, [], 'ru')).toThrow();
    expect(() => applyNutritionTranslations(old, slots, [['Protein']], 'ru')).toThrow();
  });
});
