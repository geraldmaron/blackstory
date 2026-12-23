/**
 * GENERATED FILE — DO NOT HAND-EDIT.
 *
 * Produced by apps/mobile/scripts/generate-brand-tokens.ts from brand/tokens
 * (colors.json, typography.json, brand.css) plus the cited supplementary
 * sources in apps/mobile/scripts/tokens/supplementary-source.ts. To change a
 * value, edit the source and re-run:
 *
 *   pnpm --filter @repo/mobile tokens:generate
 *
 * A no-drift test (src/ui/tokens/__tests__/no-drift.test.ts) re-runs the
 * generator and fails CI if this file's committed content differs from what
 * the generator would produce right now.
 */

/** Brand type-family names, from brand/tokens/typography.json. */
export const fontFamilies = {
  "display": "Outfit",
  "uiBody": "Geist",
  "editorial": "Newsreader",
  "dataMono": "Geist Mono"
} as const;

/** Role -> size/lineHeight/weight/family-role scale (see supplementary-source.ts for provenance). */
export const typeScale = {
  "display": {
    "size": 30,
    "lineHeight": 35,
    "weight": "800",
    "family": "display"
  },
  "headline": {
    "size": 22,
    "lineHeight": 27,
    "weight": "700",
    "family": "display"
  },
  "title": {
    "size": 17,
    "lineHeight": 23,
    "weight": "600",
    "family": "display"
  },
  "body": {
    "size": 15,
    "lineHeight": 22,
    "weight": "400",
    "family": "uiBody"
  },
  "bodyEmphasis": {
    "size": 15,
    "lineHeight": 21,
    "weight": "600",
    "family": "uiBody"
  },
  "bodySmall": {
    "size": 13.5,
    "lineHeight": 19,
    "weight": "400",
    "family": "uiBody"
  },
  "caption": {
    "size": 12,
    "lineHeight": 16,
    "weight": "500",
    "family": "uiBody"
  },
  "editorial": {
    "size": 16,
    "lineHeight": 25,
    "weight": "400",
    "family": "editorial"
  },
  "meta": {
    "size": 11,
    "lineHeight": 15,
    "weight": "500",
    "family": "dataMono"
  },
  "numeral": {
    "size": 38,
    "lineHeight": 42,
    "weight": "800",
    "family": "display"
  }
} as const;

export type FontFamilyRole = keyof typeof fontFamilies;
export type TypeScaleRole = keyof typeof typeScale;
