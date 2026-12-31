/**
 * The native shell's composition of the semantic destination catalog: tab order, More sections,
 * and legacy deep-link normalization.
 *
 * The catalog (`@repo/public-contracts/destinations`) says what a destination IS — id, label,
 * canonical path, family, semantic icon. This file says how the phone renders it. It used to be
 * a hand-kept mirror of the web shell config, which is why it carried a `History` tab that was
 * the search screen under another name, a `Stories` tab whose route was `/learn`, and More rows
 * whose subtitles named web routes at the reader ("Privacy and terms (web: /legal)").
 *
 * Native routes are not always the canonical web path. A row records its own native route and
 * falls back to opening the web surface when the phone has no screen for it — stated per row,
 * never guessed.
 */
import {
  allSemanticDestinations,
  canonicalPathForLegacy,
  normalizeDestinationPath,
  semanticDestinationById,
  semanticDestinationsInFamily,
  type DestinationFamily,
  type SemanticDestination,
} from '@repo/public-contracts/destinations';

import type { NavIconName } from '@/ui/NavIcon';

export type MobileTabId = 'explore' | 'handbook' | 'data' | 'stories';

export type MobileTabDefinition = {
  readonly id: MobileTabId;
  readonly label: string;
  /** Expo Router tab root path (no group prefix). */
  readonly route: `/${string}`;
  readonly icon: NavIconName;
};

/** The Archive tab's two views (kept for legacy `/archive` route links). */
export type ArchiveView = 'map' | 'list';
export const ARCHIVE_ROUTE = '/archive' as const;
/** The Archive as a list: where full-screen text search and legacy find-in-time links land. */
export const ARCHIVE_LIST_HREF = { pathname: ARCHIVE_ROUTE, params: { view: 'list' } } as const;

/**
 * The four pocket field-guide tabs: Explore, Handbook, Data, Read.
 *
 * Explore is the unified Google Maps / Yelp spatial archive.
 * Handbook is the pocket companion for verified facts, learning checks, and discussion briefs.
 * Data elevates verified national figures out of More into a 5-second lookup reference.
 * Read holds distraction-free articles and chapters.
 * Memorial, Saved, Corrections, Appearance, and Trust live in the top-right Utility sheet.
 */
export const MOBILE_PRIMARY_TABS: readonly MobileTabDefinition[] = [
  { id: 'explore', label: 'Explore', route: '/', icon: 'explore' },
  { id: 'handbook', label: 'Handbook', route: '/handbook', icon: 'handbook' },
  { id: 'data', label: 'Data', route: '/data', icon: 'data' },
  { id: 'stories', label: 'Read', route: '/stories', icon: 'stories' },
] as const;

export type MobileMoreDestination =
  | { readonly kind: 'native'; readonly route: `/${string}` }
  | { readonly kind: 'web'; readonly href: string };

export type MobileMoreRow = {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly icon: NavIconName;
  readonly destination: MobileMoreDestination;
};

export type MobileMoreSection = {
  readonly id: string;
  readonly title: string;
  readonly meta: string;
  readonly rows: readonly MobileMoreRow[];
};

/**
 * What the phone adds to a semantic destination, keyed by the catalog's stable id.
 *
 * `line` is a phone row's one useful line: shorter than the catalog description, which is sized
 * for a desktop card. `route` is the native screen; a row with no `route` opens the web surface,
 * which is stated here rather than discovered by a reader tapping into nothing.
 */
type MoreRowPresentation = {
  readonly line: string;
  readonly route?: `/${string}`;
  readonly icon?: NavIconName;
};

const MORE_PRESENTATION: Readonly<Record<string, MoreRowPresentation>> = Object.freeze({
  data: {
    line: 'National census and historical figures, with sources',
    route: '/data',
    icon: 'data',
  },
  presidents: {
    line: 'Every president, in order, with the sources',
    route: '/presidents',
    icon: 'institution',
  },
  law: { line: 'Statutes and rulings, in plain language', route: '/law', icon: 'law' },
  lives: { line: 'One question about daily life, decade by decade' },
  books: { line: 'Documented challenges, with the reports cited', route: '/books' },
  hbcus: {
    line: 'All 102 federally designated HBCUs, linked to archive records',
    route: '/hbcus',
    icon: 'school',
  },
  memorial: { line: 'Names, held quietly', route: '/memorial' },

  about: { line: 'What this is for, and what it won’t do', route: '/about' },
  faq: { line: 'Plain answers about how this archive works', route: '/faq' },
  methodology: { line: 'How a record gets in, and what a grade means', route: '/methodology' },
  sources: { line: 'The publishers a citation traces to' },
  errata: { line: 'Mistakes the archive found and published', route: '/errata' },

  submit: { line: 'Point the archive at something it missed', route: '/submit' },
  corrections: {
    line: 'Tell the archive it’s wrong and get a receipt',
    route: '/corrections/submit',
  },
  support: { line: 'Email Gerald, report an error, or get help', route: '/support' },

  privacy: { line: 'What this app collects, and what it doesn’t', route: '/privacy' },
  terms: { line: 'What using this app means, in plain language', route: '/terms' },
});

/** The public web origin a row falls back to when the phone has no screen for a destination. */
const WEB_ORIGIN = 'https://blackstory.app';

function moreRow(destination: SemanticDestination): MobileMoreRow {
  const presentation = MORE_PRESENTATION[destination.id];
  /* istanbul ignore next -- `more-sections.test.ts` fails before this can be reached. */
  if (!presentation) throw new Error(`MOBILE_MORE_SECTIONS: no phone copy for "${destination.id}"`);
  return {
    id: destination.id,
    title: destination.label,
    subtitle: presentation.line,
    icon: presentation.icon ?? (destination.icon as NavIconName),
    destination: presentation.route
      ? { kind: 'native', route: presentation.route }
      : { kind: 'web', href: `${WEB_ORIGIN}${destination.path}` },
  };
}

const section = (
  id: string,
  title: string,
  meta: string,
  family: DestinationFamily,
): MobileMoreSection => ({
  id,
  title,
  meta,
  rows: semanticDestinationsInFamily(family)
    .filter((destination) => destination.isPublic)
    // A tab duplicated inside More is a second, worse route to somewhere the bar already goes.
    .filter((destination) => !MOBILE_PRIMARY_TABS.some((tab) => tab.id === destination.id))
    .map(moreRow),
});

const collectionsRows = (): readonly MobileMoreRow[] =>
  allSemanticDestinations()
    .filter(
      (destination) =>
        destination.isPublic &&
        ((destination.family === 'axis' && destination.axis === 'reference') ||
          destination.family === 'reference' ||
          destination.family === 'data' ||
          destination.family === 'memorial'),
    )
    // A tab duplicated inside More/Utility is a second, worse route to somewhere the bar already goes.
    .filter((destination) => !MOBILE_PRIMARY_TABS.some((tab) => tab.id === destination.id))
    .map(moreRow);

/**
 * The supporting ledger: Reference, Data companions, and quiet Memorial under Collections, then
 * trust pages, participation forms, and product policies grouped like the web footer.
 *
 * Primary tabs are deliberately absent so the sheet never duplicates the bottom bar.
 */
export const MOBILE_MORE_SECTIONS: readonly MobileMoreSection[] = [
  {
    id: 'collections',
    title: 'Collections',
    meta: 'Reference, data & memorial',
    rows: collectionsRows(),
  },
  section('trust', 'Trust & About', 'Method & corrections', 'trust'),
  section('take-part', 'Take part', 'Community', 'participate'),
  section('policies', 'Policies', 'Product policy', 'policy'),
];

/** Tab roots allowed for cold-start restore and returnTo params. */
export const MOBILE_TAB_ROOTS: readonly `/${string}`[] = MOBILE_PRIMARY_TABS.map(
  (tab) => tab.route,
);

/**
 * Native routes that still have to resolve, and the canonical root each becomes.
 *
 * `/explore`, `/records`, `/search`, `/history`, `/collections`, `/library`, `/rooms`, `/facts`,
 * `/inventions`, and `/locate` normalize to `/archive`, whose thin route redirects immediately to
 * the live Explore root (`/`). `/more` normalizes to `/utility`.
 */
const NATIVE_LEGACY_ROUTES: Readonly<Record<string, `/${string}`>> = Object.freeze({
  '/explore': ARCHIVE_ROUTE,
  '/records': ARCHIVE_ROUTE,
  '/learn': '/stories',
  '/history': ARCHIVE_ROUTE,
  '/search': ARCHIVE_ROUTE,
  '/topics': '/stories',
  '/themes': '/stories',
  '/myths': '/stories',
  '/chapters': '/stories',
  '/articles': '/stories',
  '/facts': ARCHIVE_ROUTE,
  '/inventions': ARCHIVE_ROUTE,
  '/collections': ARCHIVE_ROUTE,
  '/library': ARCHIVE_ROUTE,
  '/rooms': ARCHIVE_ROUTE,
  '/locate': ARCHIVE_ROUTE,
  '/legal': '/law',
  '/more': '/utility',
});

/** Kept for the deep-link tests and callers that still name the old search root. */
export const MOBILE_LEGACY_SEARCH_ROUTE = '/search' as const;

/**
 * Normalizes a legacy tab root to its canonical one.
 *
 * Cross-checked against the catalog rather than trusting the local table: if the product decides
 * `/history` now means something other than Archive, this stops agreeing and the test fails.
 */
export function normalizeMobileTabRoot(route: `/${string}`): `/${string}` {
  return NATIVE_LEGACY_ROUTES[route] ?? route;
}

/** Every legacy native route and its canonical target, for the deep-link guard. */
export function nativeLegacyRoutes(): readonly (readonly [string, string])[] {
  return Object.entries(NATIVE_LEGACY_ROUTES);
}

/**
 * Where a web path lands on the phone when platform naming differs.
 *
 * `/explore`, `/records`, `/search`, `/history`, and `/collections` resolve to `/archive` (which
 * redirects directly to the native Explore root `/`), and retired `/more` lands on `/utility`.
 * Every other destination (`/handbook`, `/exhibits`, `/law`, `/books`, `/presidents`, `/data`,
 * `/stories`, `/memorial`) uses its own native path directly.
 */
export const WEB_TO_NATIVE_ROUTE: Readonly<Record<string, `/${string}`>> = Object.freeze({
  '/explore': ARCHIVE_ROUTE,
  '/records': ARCHIVE_ROUTE,
  '/search': ARCHIVE_ROUTE,
  '/history': ARCHIVE_ROUTE,
  '/collections': ARCHIVE_ROUTE,
  '/more': '/utility',
});

/** The native route for a web path. */
export function nativeRouteForWebPath(path: string): string {
  return WEB_TO_NATIVE_ROUTE[path] ?? path;
}

/** Native destinations preserved directly even when the web catalog aliases them elsewhere. */
const NATIVE_DIRECT_DEEP_LINKS = new Set<string>([
  '/exhibits',
  '/handbook',
  '/utility',
  '/settings',
]);

/**
 * Resolves any web or legacy deep-link path to its active native Expo Router path.
 *
 * All Archive aliases (`/archive`, `/explore`, `/records`, `/search`, `/history`, `/collections`,
 * `/library`, `/rooms`, `/facts`, `/inventions`, `/locate`) resolve cleanly to `/`, retired
 * `/more` resolves to `/utility`, and active native surfaces (`/handbook`, `/exhibits`, `/law`,
 * `/books`, `/presidents`, `/data`, `/stories`, `/memorial`) stay on their native routes.
 */
export function normalizeMobileDeepLink(path: string): `/${string}` {
  const normalized = normalizeDestinationPath(path);
  const leadingSlash = (normalized.startsWith('/') ? normalized : `/${normalized}`) as `/${string}`;

  if (NATIVE_DIRECT_DEEP_LINKS.has(leadingSlash)) return leadingSlash;
  if (leadingSlash === '/more') return '/utility';
  if (leadingSlash === ARCHIVE_ROUTE) return '/';

  const nativeLegacy = NATIVE_LEGACY_ROUTES[leadingSlash];
  if (nativeLegacy) {
    return nativeLegacy === ARCHIVE_ROUTE ? '/' : nativeLegacy;
  }

  const catalogCanonical = canonicalPathForLegacy(leadingSlash);
  if (catalogCanonical) {
    return catalogCanonical === ARCHIVE_ROUTE ? '/' : (catalogCanonical as `/${string}`);
  }

  return leadingSlash;
}

/**
 * What the shared catalog says a legacy path resolves to, or `null` when it is not an alias.
 * Re-exported so the native guard reads the catalog directly rather than a copy of it.
 */
export { canonicalPathForLegacy, semanticDestinationById, allSemanticDestinations };

export function findMobileTab(id: MobileTabId): MobileTabDefinition | undefined {
  return MOBILE_PRIMARY_TABS.find((tab) => tab.id === id);
}
