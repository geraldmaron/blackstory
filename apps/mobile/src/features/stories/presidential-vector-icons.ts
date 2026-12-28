/**
 * Native iOS SF Symbols + Ionicons fallback mapping and shared flat-matte token palettes
 * for the 12-vector Presidential Impact Scorecard (`@repo/domain/presidents`).
 *
 * Pure TypeScript (no JSX) so the icon specs, term-year parsers, and WCAG AA token
 * resolvers can be shared across `PresidentsScreen`, `PresidentScorecardSheet`, and
 * `PresidentDetailScorecard`.
 */
import type Ionicons from '@expo/vector-icons/Ionicons';
import type { SFSymbol } from 'expo-symbols';
import {
  SCORE_LABELS,
  extractLatestTermStart,
  type EnslavementFlag,
  type ImpactVectorKey,
  type StructuralScoreView,
  type VectorScoreState,
} from '@repo/domain/presidents';
import type { ThemeRole, confidenceColors, statusColors } from '@/ui';

export type IonIconName = keyof typeof Ionicons.glyphMap;

export type VectorIconSpec = {
  readonly sf: SFSymbol;
  readonly ion: IonIconName;
  readonly chipLabel: string;
};

export type ChromeIconSpec = {
  readonly sf: SFSymbol;
  readonly ion: IonIconName;
};

/** Dedicated native SF Symbol + Ionicons fallback for each of the 12 presidential impact vectors. */
export const PRESIDENTIAL_VECTOR_ICONS: Readonly<Record<ImpactVectorKey, VectorIconSpec>> = {
  freedom: {
    sf: 'link',
    ion: 'link-outline',
    chipLabel: 'Freedom',
  },
  voting: {
    sf: 'checkmark.square',
    ion: 'checkbox-outline',
    chipLabel: 'Voting',
  },
  civil_rights: {
    sf: 'scalemass',
    ion: 'scale-outline',
    chipLabel: 'Civil Rights',
  },
  justice: {
    sf: 'hammer',
    ion: 'hammer-outline',
    chipLabel: 'Policing',
  },
  courts: {
    sf: 'building.columns',
    ion: 'business-outline',
    chipLabel: 'Courts',
  },
  housing: {
    sf: 'house',
    ion: 'home-outline',
    chipLabel: 'Housing',
  },
  education: {
    sf: 'graduationcap',
    ion: 'school-outline',
    chipLabel: 'Education',
  },
  labor: {
    sf: 'briefcase',
    ion: 'briefcase-outline',
    chipLabel: 'Labor',
  },
  funding: {
    sf: 'banknote',
    ion: 'cash-outline',
    chipLabel: 'Funding',
  },
  military: {
    sf: 'shield',
    ion: 'shield-outline',
    chipLabel: 'Military',
  },
  representation: {
    sf: 'person.2',
    ion: 'people-outline',
    chipLabel: 'Representation',
  },
  health: {
    sf: 'heart.text.square',
    ion: 'medkit-outline',
    chipLabel: 'Health',
  },
};

export type PresidentialChromeIconKey =
  | 'all'
  | 'enslavement'
  | 'sort'
  | 'methodology'
  | 'chevronDown'
  | 'chevronUp'
  | 'chevronLeft'
  | 'chevronRight'
  | 'close'
  | 'external';

/** Supporting SF Symbols + Ionicons fallbacks for sort pills, filters, and modal sheet controls. */
export const PRESIDENTIAL_CHROME_ICONS: Readonly<
  Record<PresidentialChromeIconKey, ChromeIconSpec>
> = {
  all: { sf: 'square.grid.2x2', ion: 'grid-outline' },
  enslavement: { sf: 'lock.shield', ion: 'lock-closed-outline' },
  sort: { sf: 'arrow.up.arrow.down', ion: 'swap-vertical-outline' },
  methodology: { sf: 'slider.horizontal.3', ion: 'options-outline' },
  chevronDown: { sf: 'chevron.down', ion: 'chevron-down' },
  chevronUp: { sf: 'chevron.up', ion: 'chevron-up' },
  chevronLeft: { sf: 'chevron.left', ion: 'chevron-back' },
  chevronRight: { sf: 'chevron.right', ion: 'chevron-forward' },
  close: { sf: 'xmark', ion: 'close' },
  external: { sf: 'arrow.up.right.square', ion: 'open-outline' },
};

export function vectorChipLabel(vector: ImpactVectorKey): string {
  return PRESIDENTIAL_VECTOR_ICONS[vector].chipLabel;
}

export function vectorStateAccessibilityLabel(label: string, state: VectorScoreState): string {
  if (state === 'not_applicable') return `${label}: Not applicable in this era`;
  if (state === 'no_documented_action') return `${label}: No major documented act`;
  return `${label}: ${SCORE_LABELS[state]}`;
}

export type ScoreSurfacePalette = {
  readonly bg: string;
  readonly border: string;
  readonly fg: string;
};

type ConfidencePalette = (typeof confidenceColors)['light'] | (typeof confidenceColors)['dark'];
type StatusPalette = (typeof statusColors)['light'] | (typeof statusColors)['dark'];

/**
 * Resolves WCAG 2.2 AA flat-matte colors for an individual vector cell from generated tokens.
 * Never uses neon hues or ungrounded hex literals.
 */
export function resolveVectorStatePalette(
  state: VectorScoreState,
  theme: ThemeRole,
  confidence: ConfidencePalette,
  status: StatusPalette,
): ScoreSurfacePalette {
  if (state === 2) {
    return {
      bg: confidence.high.bg,
      border: confidence.high.border,
      fg: confidence.high.fg,
    };
  }
  if (state === 1) {
    return {
      bg: theme.surfaceRaised,
      border: confidence.high.border,
      fg: confidence.high.fg,
    };
  }
  if (state === 0) {
    return {
      bg: status.warning.bg,
      border: status.warning.border,
      fg: status.warning.fg,
    };
  }
  if (state === -1) {
    return {
      bg: theme.surfaceRaised,
      border: status.error.border,
      fg: status.error.fg,
    };
  }
  if (state === -2) {
    return {
      bg: status.error.bg,
      border: status.error.border,
      fg: status.error.fg,
    };
  }
  if (state === 'not_applicable') {
    return {
      bg: theme.surfaceSunken,
      border: theme.border,
      fg: theme.inkMuted,
    };
  }
  return {
    bg: theme.surface,
    border: theme.border,
    fg: theme.inkMuted,
  };
}

/** Resolves flat-matte plate colors for a president's overall score band. */
export function resolveBandTonePalette(
  bandTone: StructuralScoreView['bandTone'],
  theme: ThemeRole,
  confidence: ConfidencePalette,
  status: StatusPalette,
): ScoreSurfacePalette {
  if (bandTone === 'advance') {
    return {
      bg: confidence.high.bg,
      border: confidence.high.border,
      fg: confidence.high.fg,
    };
  }
  if (bandTone === 'harm') {
    return {
      bg: status.error.bg,
      border: status.error.border,
      fg: status.error.fg,
    };
  }
  if (bandTone === 'mixed') {
    return {
      bg: status.warning.bg,
      border: status.warning.border,
      fg: status.warning.fg,
    };
  }
  return {
    bg: theme.surfaceRaised,
    border: theme.border,
    fg: theme.inkMuted,
  };
}

/**
 * Sober mahogany/ink standing badge palette for presidents who enslaved people (P-04).
 * Always distinct from alarm/neon red and recorded outside score arithmetic.
 */
export function resolveEnslavementPalette(
  flag: EnslavementFlag,
  theme: ThemeRole,
  confidence: ConfidencePalette,
): {
  readonly label: string;
  readonly detailHeading: string;
  readonly palette: ScoreSurfacePalette;
} | null {
  if (flag === 'enslaved_in_office') {
    return {
      label: 'Enslaved in office',
      detailHeading: 'Enslaved people while in office',
      palette: {
        bg: confidence.low.bg,
        border: theme.accent,
        fg: theme.ink,
      },
    };
  }
  if (flag === 'enslaved_before_office') {
    return {
      label: 'Enslaved before office',
      detailHeading: 'Enslaved people prior to office',
      palette: {
        bg: theme.surfaceSunken,
        border: theme.borderControl,
        fg: theme.ink,
      },
    };
  }
  return null;
}

export type ParsedTermYears = {
  readonly termStart: number;
  readonly termEnd: number;
  readonly latestTermStart: number;
};

/**
 * Extracts first term start, latest term start, and latest term end year from a story `eraLabel`
 * such as `"2017–2021, 2025–"` or `"1789–1797"`. Used to sort Donald Trump (45th & 47th) first,
 * Joe Biden (46th) second, and George Washington (1st) last.
 */
export function parsePresidentTermYears(eraLabel: string, fallbackPosition = 0): ParsedTermYears {
  const yearMatches = eraLabel.match(/\b(1[789]\d{2}|20\d{2})\b/g) ?? [];
  const parsedYears = yearMatches.map((y) => Number.parseInt(y, 10)).filter(Number.isFinite);
  const firstYear = parsedYears[0] ?? 1789 + fallbackPosition * 4;
  const latestTermStart = extractLatestTermStart(eraLabel, firstYear);
  const isOngoing =
    /(?:\u2013|\u2014|-|to)\s*$/u.test(eraLabel.trim()) || /present/iu.test(eraLabel);
  const lastYear = isOngoing
    ? new Date().getFullYear()
    : (parsedYears[parsedYears.length - 1] ?? latestTermStart);
  return {
    termStart: firstYear,
    termEnd: Math.max(lastYear, latestTermStart),
    latestTermStart,
  };
}
