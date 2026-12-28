/**
 * Shareable URL state for Lives Across the Decades.
 * Lives lives at one canonical route (`/lives`), with the decade x region evidence appendix
 * addressed via hash (`#appendix` or `#appendix?area=...&decade=...&race=...`) so query
 * normalization on `/lives` never triggers a second redirect hop or fragments the page cache.
 * Every group stays on screen; `race` only changes emphasis. Unknown values fall back to defaults.
 */
import {
  LIVES_DECADES,
  LIVES_NATIONAL,
  isLivesDecade,
  isLivesLens,
  livesAreaBySlug,
  type LivesDecade,
  type LivesLens,
} from '@repo/domain/statistics/lives';

export type LivesViewState = {
  readonly race: LivesLens;
  readonly decade: LivesDecade;
};

export type LivesAppendixHashState = {
  readonly open: boolean;
  readonly areaSlug: string;
  readonly view: LivesViewState;
};

export const DEFAULT_LIVES_VIEW: LivesViewState = {
  race: 'black',
  // The latest decade, so the appendix opens on a published finding, not on an absence.
  decade: LIVES_DECADES[LIVES_DECADES.length - 1]!,
};

/** Immersive Lives room. Data Act II still deep-links with `#lives` into a compact entry. */
export const LIVES_CANONICAL_PATH = '/lives';

/** Fragment anchor for the consolidated evidence appendix tab on `/lives`. */
export const LIVES_APPENDIX_HASH = 'appendix';

/** Canonical appendix href on `/lives` (replaces the retired `/lives/explorer` route). */
export const LIVES_EXPLORER_PATH = `${LIVES_CANONICAL_PATH}#${LIVES_APPENDIX_HASH}`;

export const LIVES_DATA_ENTRY_PATH = '/data';

export type RawLivesSearchParams = Readonly<Record<string, string | readonly string[] | undefined>>;

function firstValue(raw: string | readonly string[] | undefined): string | undefined {
  if (raw === undefined) return undefined;
  return typeof raw === 'string' ? raw : raw[0];
}

export function parseLivesSearchParams(raw: RawLivesSearchParams): LivesViewState {
  const race = (firstValue(raw.race) ?? '').trim();
  const decadeText = (firstValue(raw.decade) ?? '').trim().replace(/s$/, '');
  const decade = /^\d{4}$/.test(decadeText) ? Number(decadeText) : Number.NaN;
  return {
    race: isLivesLens(race) ? race : DEFAULT_LIVES_VIEW.race,
    decade: isLivesDecade(decade) ? decade : DEFAULT_LIVES_VIEW.decade,
  };
}

export function parseLivesAreaSlug(raw: RawLivesSearchParams): string {
  const slug = (firstValue(raw.area) ?? '').trim();
  return livesAreaBySlug(slug)?.slug ?? LIVES_NATIONAL.slug;
}

export function buildLivesSearchParams(state: LivesViewState): string {
  const params = new URLSearchParams();
  if (state.race !== DEFAULT_LIVES_VIEW.race) params.set('race', state.race);
  if (state.decade !== DEFAULT_LIVES_VIEW.decade) params.set('decade', String(state.decade));
  return params.toString();
}

/** Decade x area evidence appendix href on `/lives` using the `#appendix` fragment. */
export function buildLivesHref(areaSlug: string, state: LivesViewState): string {
  const params = new URLSearchParams();
  if (areaSlug !== LIVES_NATIONAL.slug) params.set('area', areaSlug);
  if (state.race !== DEFAULT_LIVES_VIEW.race) params.set('race', state.race);
  if (state.decade !== DEFAULT_LIVES_VIEW.decade) params.set('decade', String(state.decade));
  const query = params.toString();
  return query ? `${LIVES_EXPLORER_PATH}?${query}` : LIVES_EXPLORER_PATH;
}

/** Parse a `#appendix`, `#appendix-<region>`, `#appendix?...`, or `#L-0x` hash on `/lives`. */
export function parseLivesAppendixHash(hash: string): LivesAppendixHashState {
  const trimmed = hash.replace(/^#/, '').trim();
  if (!trimmed) {
    return { open: false, areaSlug: LIVES_NATIONAL.slug, view: DEFAULT_LIVES_VIEW };
  }
  if (/^L-0[1-3]$/.test(trimmed)) {
    return { open: true, areaSlug: LIVES_NATIONAL.slug, view: DEFAULT_LIVES_VIEW };
  }
  if (trimmed === LIVES_APPENDIX_HASH) {
    return { open: true, areaSlug: LIVES_NATIONAL.slug, view: DEFAULT_LIVES_VIEW };
  }
  if (trimmed.startsWith(`${LIVES_APPENDIX_HASH}?`)) {
    const params = new URLSearchParams(trimmed.slice(LIVES_APPENDIX_HASH.length + 1));
    const bag: { area?: string; race?: string; decade?: string } = {};
    const area = params.get('area');
    const race = params.get('race');
    const decade = params.get('decade');
    if (area !== null) bag.area = area;
    if (race !== null) bag.race = race;
    if (decade !== null) bag.decade = decade;
    return {
      open: true,
      areaSlug: parseLivesAreaSlug(bag),
      view: parseLivesSearchParams(bag),
    };
  }
  if (trimmed.startsWith(`${LIVES_APPENDIX_HASH}-`)) {
    const candidate = trimmed.slice(LIVES_APPENDIX_HASH.length + 1);
    return {
      open: true,
      areaSlug: parseLivesAreaSlug({ area: candidate }),
      view: DEFAULT_LIVES_VIEW,
    };
  }
  return { open: false, areaSlug: LIVES_NATIONAL.slug, view: DEFAULT_LIVES_VIEW };
}

/** Compact Data Act II entry that still scrolls to `#lives`. */
export function buildLivesDataEntryHref(areaSlug: string, state: LivesViewState): string {
  const params = new URLSearchParams();
  if (areaSlug !== LIVES_NATIONAL.slug) params.set('area', areaSlug);
  if (state.race !== DEFAULT_LIVES_VIEW.race) params.set('race', state.race);
  if (state.decade !== DEFAULT_LIVES_VIEW.decade) params.set('decade', String(state.decade));
  const query = params.toString();
  const path = query ? `${LIVES_DATA_ENTRY_PATH}?${query}` : LIVES_DATA_ENTRY_PATH;
  return `${path}#lives`;
}
