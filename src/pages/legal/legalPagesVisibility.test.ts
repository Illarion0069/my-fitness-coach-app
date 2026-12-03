import { describe, it, expect } from 'vitest';
import { LEGAL_PAGES_PUBLIC, privacy, terms } from './legalContent';

describe('legal pages visibility', () => {
  it('stays hidden until the owner approves the wording', () => {
    expect(LEGAL_PAGES_PUBLIC).toBe(false);
  });

  it('keeps unapproved items in both drafts', () => {
    const hasOpenItem = (sections: { todo?: boolean }[]) => sections.some(s => s.todo === true);
    expect(hasOpenItem(privacy.en.sections)).toBe(true);
    expect(hasOpenItem(privacy.ru.sections)).toBe(true);
    expect(hasOpenItem(terms.en.sections)).toBe(true);
    expect(hasOpenItem(terms.ru.sections)).toBe(true);
  });
});
