import { describe, it, expect } from 'vitest';
import { resolveInitialTheme } from './ThemeContext';

describe('starting theme', () => {
  it('starts light when the person has never chosen a theme', () => {
    expect(resolveInitialTheme(null)).toBe('light');
    expect(resolveInitialTheme('something-else')).toBe('light');
  });
  it('keeps dark only for a person who switched to it', () => {
    expect(resolveInitialTheme('dark')).toBe('dark');
    expect(resolveInitialTheme('light')).toBe('light');
  });
});
