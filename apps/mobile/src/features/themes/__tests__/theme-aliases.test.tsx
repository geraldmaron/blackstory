/**
 * Unit tests for retired `/themes` redirects aligned with web's theme alias table.
 */
import { render } from '@testing-library/react-native';

import {
  RETIRED_THEMES_FALLBACK_HREF,
  THEME_CHAPTER_SLUGS,
  parseThemeId,
  resolveRetiredThemeHref,
} from '../theme-aliases';
import ThemesBrowseRedirectRoute from '@/app/themes/index';
import ThemesDetailRedirectRoute from '@/app/themes/[themeId]';

const mockRedirect = jest.fn((_props: { readonly href: string }) => null);
let mockParams: { themeId?: string | string[] } = {};

jest.mock('expo-router', () => ({
  Redirect: (props: { readonly href: string }) => mockRedirect(props),
  useLocalSearchParams: () => mockParams,
}));

describe('retired /themes aliases and redirects', () => {
  beforeEach(() => {
    mockRedirect.mockClear();
    mockParams = {};
  });

  it('matches web THEME_CHAPTER_SLUGS 1:1', () => {
    expect(THEME_CHAPTER_SLUGS).toEqual({
      redlining: 'buying-a-home',
      wealth_gap: 'the-gap-that-never-closed',
    });
  });

  it('resolves authored theme aliases to their /stories chapter slugs', () => {
    expect(resolveRetiredThemeHref('redlining')).toBe('/stories/buying-a-home');
    expect(resolveRetiredThemeHref('wealth_gap')).toBe('/stories/the-gap-that-never-closed');
    expect(resolveRetiredThemeHref('  Redlining  ')).toBe('/stories/buying-a-home');
    expect(resolveRetiredThemeHref(['wealth_gap'])).toBe('/stories/the-gap-that-never-closed');
  });

  it('falls back to /stories for unknown, malformed, or prototype-key theme ids', () => {
    expect(resolveRetiredThemeHref('voting_rights')).toBe(RETIRED_THEMES_FALLBACK_HREF);
    expect(resolveRetiredThemeHref('unknown_theme')).toBe('/stories');
    expect(resolveRetiredThemeHref('')).toBe('/stories');
    expect(resolveRetiredThemeHref(undefined)).toBe('/stories');
    expect(resolveRetiredThemeHref('../evil')).toBe('/stories');
    expect(resolveRetiredThemeHref('constructor')).toBe('/stories');
    expect(resolveRetiredThemeHref('toString')).toBe('/stories');
  });

  it('parses theme ids defensively', () => {
    expect(parseThemeId('redlining')).toBe('redlining');
    expect(parseThemeId('wealth_gap')).toBe('wealth_gap');
    expect(parseThemeId('../evil')).toBeNull();
    expect(parseThemeId('')).toBeNull();
  });

  it('redirects /themes to /stories', async () => {
    await render(<ThemesBrowseRedirectRoute />);
    expect(mockRedirect).toHaveBeenCalledWith({ href: '/stories' });
  });

  it('redirects /themes/[themeId] for redlining, wealth_gap, and unknown themes', async () => {
    mockParams = { themeId: 'redlining' };
    await render(<ThemesDetailRedirectRoute />);
    expect(mockRedirect).toHaveBeenLastCalledWith({ href: '/stories/buying-a-home' });

    mockParams = { themeId: 'wealth_gap' };
    await render(<ThemesDetailRedirectRoute />);
    expect(mockRedirect).toHaveBeenLastCalledWith({ href: '/stories/the-gap-that-never-closed' });

    mockParams = { themeId: 'school_segregation' };
    await render(<ThemesDetailRedirectRoute />);
    expect(mockRedirect).toHaveBeenLastCalledWith({ href: '/stories' });
  });
});
