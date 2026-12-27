/**
 * Retired `/themes` alias table aligned 1:1 with web's permanent 308 redirect table
 * (`apps/web/src/lib/redirects/theme-alias-table.mjs`).
 *
 * Legacy `/themes` and `/themes/[themeId]` links route into authored `/stories/<slug>`
 * chapters when present, or fall back to `/stories`.
 */
export const THEME_CHAPTER_SLUGS: Readonly<Record<string, string>> = Object.freeze({
  redlining: 'buying-a-home',
  wealth_gap: 'the-gap-that-never-closed',
});

export const RETIRED_THEMES_FALLBACK_HREF = '/stories' as const;

/** Defensive parse for legacy `/themes/[themeId]` route params (alphanumeric + `_` / `-`). */
export function parseThemeId(raw: unknown): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().toLowerCase();
  if (trimmed.length === 0 || trimmed.length > 80) return null;
  if (!/^[a-z0-9]+(?:[_-][a-z0-9]+)*$/.test(trimmed)) return null;
  return trimmed;
}

/** Resolve a legacy `/themes/[themeId]` param to its canonical `/stories` destination. */
export function resolveRetiredThemeHref(rawThemeId: unknown): string {
  const themeId = parseThemeId(rawThemeId);
  if (!themeId) return RETIRED_THEMES_FALLBACK_HREF;
  if (!Object.prototype.hasOwnProperty.call(THEME_CHAPTER_SLUGS, themeId)) {
    return RETIRED_THEMES_FALLBACK_HREF;
  }
  const slug = THEME_CHAPTER_SLUGS[themeId];
  return slug ? `/stories/${slug}` : RETIRED_THEMES_FALLBACK_HREF;
}
