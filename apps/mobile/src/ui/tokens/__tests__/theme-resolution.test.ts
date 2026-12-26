/**
 * Theme resolution tests: dark-first Night Stage default when unspecified,
 * honoring explicit OS light when system mode is selected.
 */
import { resolveThemeName } from '../index';

describe('resolveThemeName', () => {
  it('selects light only for an explicit light scheme', () => {
    expect(resolveThemeName('light')).toBe('light');
  });

  it('defaults to dark for dark, unspecified, and null (Night Stage default)', () => {
    expect(resolveThemeName('dark')).toBe('dark');
    expect(resolveThemeName('unspecified')).toBe('dark');
    expect(resolveThemeName(null)).toBe('dark');
    expect(resolveThemeName(undefined)).toBe('dark');
  });
});
