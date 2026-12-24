export type NutritionLang = 'ru' | 'en';

/** Legacy text may be used only when it actually belongs to the selected language. */
export function matchesNutritionLanguage(value: unknown, lang: NutritionLang): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  if (lang === 'en') return !/[А-Яа-яЁё]/.test(value);
  const withoutUnits = value.replace(/\b(kcal|AI|BMI|BMR|TDEE|ml|kg|cm|g|l)\b/gi, '');
  return !/[a-z]{2,}/i.test(withoutUnits);
}

export function nutritionText(item: any, field: string, lang: NutritionLang): string {
  const localized = item?.[`${field}_${lang}`];
  if (matchesNutritionLanguage(localized, lang)) return localized;
  return matchesNutritionLanguage(item?.[field], lang) ? item[field] : '';
}

export function nutritionList(item: any, field: string, lang: NutritionLang): string[] {
  const values = item?.[`${field}_${lang}`] ?? item?.[field];
  return Array.isArray(values) ? values.filter((v) => matchesNutritionLanguage(v, lang)) : [];
}

type Slot = { path: (string | number)[]; text: string | string[] };
/** Only language fields are patched. Scores, amounts and accounting never enter the patch. */
export function nutritionTranslationSlots(analysis: any, lang: NutritionLang): Slot[] {
  const slots: Slot[] = [];
  const add = (item: any, field: string, path: (string | number)[], list = false) => {
    const value = item?.[`${field}_${lang}`] ?? item?.[field];
    if (list && Array.isArray(value) && value.every(v => matchesNutritionLanguage(v, lang))) return;
    if (!list && matchesNutritionLanguage(value, lang)) return;
    const source = value ?? item?.[`${field}_${lang === 'ru' ? 'en' : 'ru'}`];
    if ((list && Array.isArray(source) && source.length) || (!list && typeof source === 'string' && source.trim())) {
      slots.push({ path: [...path, `${field}_${lang}`], text: source });
    }
  };
  add(analysis, 'summary', []);
  (analysis?.meals ?? []).forEach((meal: any, i: number) => {
    add(meal, 'positives', ['meals', i], true);
    add(meal, 'issues', ['meals', i], true);
    (meal.score_killers ?? []).forEach((k: any, j: number) => {
      add(k, 'food', ['meals', i, 'score_killers', j]);
      add(k, 'swap', ['meals', i, 'score_killers', j]);
    });
  });
  (analysis?.boost_potential?.tips ?? []).forEach((tip: any, i: number) => add(tip, 'action', ['boost_potential', 'tips', i]));
  return slots;
}

export function applyNutritionTranslations(analysis: any, slots: Slot[], translated: unknown, lang: NutritionLang): any {
  if (!Array.isArray(translated) || translated.length !== slots.length) throw new Error('Invalid translation');
  const result = structuredClone(analysis);
  slots.forEach((slot, i) => {
    const value = translated[i];
    if (Array.isArray(slot.text)
      ? !Array.isArray(value) || value.length !== slot.text.length || !value.every(v => matchesNutritionLanguage(v, lang))
      : !matchesNutritionLanguage(value, lang)) throw new Error('Invalid translation language');
    let parent = result;
    slot.path.slice(0, -1).forEach(key => { parent = parent[key]; });
    parent[slot.path[slot.path.length - 1]] = value;
  });
  return result;
}

export const NUTRITION_LANGUAGE_RULES = `
## BILINGUAL FEEDBACK CONTRACT — overrides earlier language rules
Return BOTH Russian and English versions of ALL recommendation text in the same JSON:
Each meal: positives_ru, positives_en, issues_ru, issues_en (arrays of strings).
Each score_killers item: food_ru, food_en, swap_ru, swap_en.
Each boost_potential tip: action_ru, action_en. Also summary_ru and summary_en.
All *_ru fields MUST be fully Russian, including dish names (translate or transliterate brands); all *_en fields MUST be fully English with Latin-script names.
Never put English in a Russian field or Russian in an English field. Both versions have identical facts, scores, portions and meaning. Do not omit either version. Generic positives/issues/food fields may remain for compatibility but are NOT substitutes for localized fields.
`;
