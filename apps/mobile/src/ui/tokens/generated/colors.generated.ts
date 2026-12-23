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

export const brandCore = {
  "ebonyInk": "#0A0A0A",
  "archivePaper": "#F4EFE5",
  "sand": "#D8A178",
  "bronze": "#B86B2A",
  "mahogany": "#8E4F2A",
  "copperPin": "#B86B2A"
} as const;

export const themeColors = {
  "light": {
    "canvas": "#F8F4EC",
    "surface": "#FBF8F2",
    "surfaceRaised": "#FFFDF8",
    "surfacePressed": "#F4EFE5",
    "surfaceSunken": "#EDE7DA",
    "ink": "#0A0A0A",
    "inkMuted": "#6D675F",
    "inkSubtle": "#6D675F",
    "border": "#D7D0C4",
    "borderControl": "#878073",
    "borderStrong": "#0A0A0A",
    "focusRing": "#0A0A0A",
    "focusRingOffset": "#F8F4EC",
    "inverse": "#0A0A0A",
    "inverseInk": "#F4EFE5",
    "overlay": "rgba(10, 10, 10, 0.55)",
    "accent": "#8E4F2A",
    "accentGraphic": "#B86B2A",
    "accentMuted": "#D8A178"
  },
  "dark": {
    "canvas": "#131110",
    "surface": "#1B1917",
    "surfaceRaised": "#232019",
    "surfacePressed": "#0C0B0A",
    "surfaceSunken": "#0C0B0A",
    "ink": "#F4EFE5",
    "inkMuted": "#BDB5A9",
    "inkSubtle": "#BDB5A9",
    "border": "#2C2823",
    "borderControl": "#746E65",
    "borderStrong": "#F4EFE5",
    "focusRing": "#F4EFE5",
    "focusRingOffset": "#131110",
    "inverse": "#F4EFE5",
    "inverseInk": "#0A0A0A",
    "overlay": "rgba(0, 0, 0, 0.72)",
    "accent": "#D07A32",
    "accentGraphic": "#D07A32",
    "accentMuted": "#D8A178"
  }
} as const;

export const statusColors = {
  "light": {
    "warning": {
      "fg": "#6B4A17",
      "bg": "#F3E4C6",
      "border": "#AD7226",
      "cue": "Warning"
    },
    "dispute": {
      "fg": "#7A1F3D",
      "bg": "#F1DCE3",
      "border": "#B8395F",
      "cue": "Disputed"
    },
    "error": {
      "fg": "#7A1F1F",
      "bg": "#F3DCD2",
      "border": "#B83A2A",
      "cue": "Error"
    }
  },
  "dark": {
    "warning": {
      "fg": "#F0CE8E",
      "bg": "#3A2A0E",
      "border": "#D6A354",
      "cue": "Warning"
    },
    "dispute": {
      "fg": "#F0B9C9",
      "bg": "#3A1420",
      "border": "#D66E8B",
      "cue": "Disputed"
    },
    "error": {
      "fg": "#F0B3A6",
      "bg": "#3A1610",
      "border": "#D66B54",
      "cue": "Error"
    }
  }
} as const;

export const confidenceColors = {
  "light": {
    "high": {
      "fg": "#2F6B3C",
      "bg": "#DCEBDD",
      "border": "#3E8B54",
      "cue": "High confidence"
    },
    "medium": {
      "fg": "#6B6A17",
      "bg": "#EBEBC6",
      "border": "#83822A",
      "cue": "Medium confidence"
    },
    "low": {
      "fg": "#8E4F2A",
      "bg": "#F3E4C6",
      "border": "#B86B2A",
      "cue": "Low confidence"
    }
  },
  "dark": {
    "high": {
      "fg": "#A9D9B4",
      "bg": "#12301C",
      "border": "#5CAD73",
      "cue": "High confidence"
    },
    "medium": {
      "fg": "#D4D48E",
      "bg": "#2A2A0E",
      "border": "#C4C04A",
      "cue": "Medium confidence"
    },
    "low": {
      "fg": "#D98540",
      "bg": "#3A2A0E",
      "border": "#B86B2A",
      "cue": "Low confidence"
    }
  }
} as const;

/** Map plate roles, read from the web `--ds-map-*` custom properties (tokens.css). */
export const mapColors = {
  "light": {
    "land": "#fbf8f2",
    "water": "#cbbfad",
    "line": "#a2957c",
    "line2": "#6d675f",
    "road": "#ebe4d6",
    "label": "#6d675f",
    "labelHi": "#2e2a24",
    "halo": "#fbf8f2"
  },
  "dark": {
    "land": "#38332d",
    "water": "#0a0a0a",
    "line": "#7d7468",
    "line2": "#a39885",
    "road": "#4a443c",
    "label": "#b8ad9b",
    "labelHi": "#f4efe5",
    "halo": "#38332d"
  }
} as const;

/** Night Stage spatial tokens, read from web `--ds-night-*` custom properties (tokens.css). */
export const nightStage = {
  "ink": "#0a0908",
  "indigo": "#1a243d",
  "mahogany": "#861701",
  "glass": "#191512",
  "glassDeep": "#100e0c",
  "sand": "#e9bf85",
  "ember": "#d68149",
  "light": "#f3d5a5",
  "glassFill": "rgba(16, 14, 12, 0.84)",
  "glassRim": "rgba(247, 243, 238, 0.14)",
  "paper": "#F7F3EE",
  "paperMuted": "#C4B9AA",
  "quiet": "#C4B9AA"
} as const;

export type ThemeName = keyof typeof themeColors;
// Widened to plain string per field: the light/dark objects share the same
// key set but different literal hex values per key, and a type meant to
// describe "either theme's role palette" must not pin one theme's exact
// literal values (that would make the other theme's object un-assignable).
export type ThemeRole = { [K in keyof typeof themeColors.light]: string };
export type StatusName = keyof typeof statusColors.light;
export type ConfidenceLevel = keyof typeof confidenceColors.light;
