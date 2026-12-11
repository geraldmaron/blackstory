/**
 * The web destination registry: the web app's presentation of the semantic destination catalog.
 *
 * Design law: docs/ui/design-direction-v10-product-axes.md.
 *
 * TWO LAYERS, ONE TABLE. The product semantics — stable id, canonical label, canonical path,
 * parent, family, icon, public, browsable — live once in `@repo/public-contracts/destinations`,
 * where native and admin read them too. This file adds only what the web surface itself decides:
 * card copy, crawl facts, and noindex. A field
 * that only the web app can act on belongs here; a field about what a destination IS belongs in
 * the catalog.
 *
 * WHY THE SPLIT EXISTS. Before it, the same routes were written out five times — this registry,
 * the shell config's `PRIMARY_NAV`/`OVERFLOW_NAV`/`FOOTER_NAV_COLUMNS`, the sitemap's static
 * list, the mobile shell's tab table, and whatever each room hand-linked. Five lists is five
 * chances to disagree, and they did: the shell config went on emitting `/chapters` and `/library`
 * for months after both became permanent redirects, so the top nav on every page pointed into a
 * 308, and the mobile tab bar carried a `History` tab that was a renamed search screen.
 *
 * ONE TABLE, FIVE READERS: the breadcrumb chain, the /collections hub, the site footer, the
 * command palette's Go section, and the sitemap. `destination-registry.test.ts` fails when a
 * route classified in `surface-classes.ts` has no entry here, which is what makes "a new public
 * route cannot be missing from the footer" a test rather than a habit.
 *
 * WHAT IS NOT HERE. Endpoints — redirects, JSON, feeds, crawler files. They render no chrome and
 * are no reader's destination; `ENDPOINT_ROUTES` in `surface-classes.ts` is their list. A route
 * that appears in neither is an omission and fails the coverage test.
 */

import {
  allSemanticDestinations,
  normalizeDestinationPath,
  semanticDestinationsInFamily,
  type DestinationFamily,
  type DestinationIconId,
  type SemanticDestination,
} from '@repo/public-contracts/destinations';

import { CLASSIFIED_PATHS } from './surface-classes';

/**
 * The footer's groups, in order, plus `find`.
 *
 * `find` is the four product axes and the door. `read` is the collections the /collections hub
 * lists; `check` and `take-part` are the trust pages and forms that About lists. Listing an axis
 * as an ordinary row is how Records once read as a supporting page rather than as one of the
 * ways into the product, so `find` is never a row in either list.
 */
export const DESTINATION_GROUPS = ['find', 'read', 'check', 'take-part'] as const;
export type DestinationGroup = (typeof DESTINATION_GROUPS)[number];

/** The semantic family each rendered group draws from. One family, one group, no overlap. */
const GROUP_FAMILY: Readonly<Record<DestinationGroup, DestinationFamily>> = Object.freeze({
  find: 'axis',
  read: 'read',
  check: 'trust',
  'take-part': 'participate',
});

/** The heading each group renders under in the footer. `find` has none. */
export const GROUP_HEADINGS: Readonly<Record<DestinationGroup, string | null>> = Object.freeze({
  find: null,
  read: 'Collections',
  check: 'How it decides',
  'take-part': 'Add to it',
});

/** The browsable groups, in render order. The axes are not among them. */
export const BROWSE_GROUPS: readonly DestinationGroup[] = ['read', 'check', 'take-part'];

/**
 * What the web surface adds to a semantic destination. Keyed by the catalog's stable id, so a
 * renamed route cannot silently lose its presentation.
 */
type WebPresentation = {
  /**
   * Card title, when a card wants a verb the breadcrumb should not have. "Submit" is the right
   * crumb; "Submit a lead" is the right card.
   */
  readonly cardTitle?: string;
  /**
   * What sort of thing this destination is, for the About page's cards.
   */
  readonly kind?: string;
  /**
   * Crawl facts, present exactly when this route belongs in the sitemap.
   *
   * Absent means "do not advertise": either the route is not built yet, or it is deliberately
   * kept out of the index. Both cases are commented at the entry, because an unexplained missing
   * `crawl` is indistinguishable from an oversight.
   */
  readonly crawl?: {
    readonly changeFrequency: 'daily' | 'weekly' | 'monthly';
    readonly priority: number;
  };
  /**
   * Emit `noindex, follow`. Deliberately paired with NO robots.txt Disallow: a Disallowed URL is
   * never fetched, so the crawler never reads the noindex and the URL can still be indexed from
   * inbound links alone. Blocking and de-indexing are opposite instructions.
   */
  readonly noIndex?: true;
};

const WEB_PRESENTATION: Readonly<Record<string, WebPresentation>> = Object.freeze({
  home: { kind: 'PLACE', crawl: { changeFrequency: 'daily', priority: 1 } },
  // Not crawled: `/archive?view=map` is an alias that redirects to `/archive#map`, the same
  // document as `/archive`, so the sitemap would teach a URL that disowns itself.
  'archive-map': { kind: 'MAP' },
  stories: {
    kind: 'LONG FORM',
    crawl: { changeFrequency: 'weekly', priority: 0.8 },
  },
  archive: {
    kind: 'INDEX',
    crawl: { changeFrequency: 'daily', priority: 0.9 },
  },

  presidents: {
    kind: 'SERIES',
    crawl: { changeFrequency: 'weekly', priority: 0.7 },
  },
  law: {
    kind: 'REFERENCE',
    crawl: { changeFrequency: 'weekly', priority: 0.7 },
  },
  data: {
    kind: 'INDICATORS',
    crawl: { changeFrequency: 'weekly', priority: 0.6 },
  },
  lives: {
    kind: 'TIMELINE',
    crawl: { changeFrequency: 'monthly', priority: 0.6 },
  },
  books: {
    kind: 'CATALOG',
    crawl: { changeFrequency: 'weekly', priority: 0.6 },
  },
  memorial: {
    kind: 'NAMES',
    crawl: { changeFrequency: 'monthly', priority: 0.5 },
  },

  about: {
    kind: 'FRAMING',
    crawl: { changeFrequency: 'monthly', priority: 0.5 },
  },
  faq: {
    kind: 'ANSWERS',
    crawl: { changeFrequency: 'monthly', priority: 0.5 },
  },
  methodology: {
    kind: 'TRANSPARENCY',
    crawl: { changeFrequency: 'monthly', priority: 0.5 },
  },
  sources: {
    kind: 'PUBLISHERS',
    crawl: { changeFrequency: 'monthly', priority: 0.5 },
  },
  errata: {
    kind: 'CORRECTIONS',
    crawl: { changeFrequency: 'weekly', priority: 0.6 },
  },

  submit: {
    cardTitle: 'Submit a lead',
    kind: 'CONTRIBUTE',
    crawl: { changeFrequency: 'monthly', priority: 0.5 },
  },
  corrections: {
    cardTitle: 'Request a correction',
    kind: 'CORRECT',
    crawl: { changeFrequency: 'monthly', priority: 0.6 },
  },
  support: {
    kind: 'HELP',
    crawl: { changeFrequency: 'monthly', priority: 0.4 },
  },

  // Product policy. Reachable from the footer's policy row and from More on native; not a
  // browsable row, because a privacy notice is not a page a reader browses into.
  privacy: { crawl: { changeFrequency: 'monthly', priority: 0.3 } },
  // `terms` carried no `crawl` while `/terms` existed only as a bundled native screen: giving it
  // one would have advertised a web route that 404s. The web page is built, so it is sitemapped
  // on the same footing as the privacy notice.
  terms: { crawl: { changeFrequency: 'monthly', priority: 0.3 } },

  // `locate` is deliberately ABSENT, not merely uncrawled. SP-14 folded it into the Lens Where
  // group and /locate now 308s to /?find=place, so there is no page for the registry to describe
  // — the same exit /story took when its route was deprecated. A `crawl`-less entry would have
  // left it in `allDestinations()` and read as an unexplained sitemap omission. `/locate/api` is
  // unaffected: it is the geocode endpoint the PlaceFinder calls, and it lives in
  // surface-classes.ts's API list, not here.
  'mosaic-credits': { crawl: { changeFrequency: 'monthly', priority: 0.2 } },
  // No `crawl`: a fixture gallery is not a page a reader should arrive at from a search result,
  // and its content is component names rather than archive material. `noIndex` says so in the
  // page's own head, where a crawler will actually read it. See the `noIndex` doc above for why
  // this is NOT paired with a robots.txt Disallow.
  'design-system': { noIndex: true },
});

export type Destination = SemanticDestination &
  WebPresentation & { readonly group?: DestinationGroup };

const FAMILY_GROUP = new Map<DestinationFamily, DestinationGroup>(
  (Object.keys(GROUP_FAMILY) as DestinationGroup[]).map((group) => [GROUP_FAMILY[group], group]),
);

/**
 * Every rendered public route, in the catalog's product order.
 *
 * A destination's `group` is derived from its family, so a route joins Collections or About, the
 * footer and the palette by being classified once rather than by being remembered in four places.
 * A family with no rendered group (`policy`, `record`, `utility`) yields no group, which is what
 * keeps a privacy notice and a fixture gallery off every list.
 */
/**
 * Where the web's routes differ from the shared catalog (docs/ui/DESIGN.md section 8, phase 4b).
 *
 * The catalog in `@repo/public-contracts` is also the app's, and the app keeps its Map, Records
 * and collections screens until its own phase, so the catalog is not edited here. On the web the
 * list and the map are two views of one Archive, the collections hub is the Archive's lens
 * chips, and the old addresses redirect (`lib/redirects/archive-routing.ts`).
 */
const WEB_ROUTES: Readonly<Record<string, Partial<SemanticDestination> | null>> = Object.freeze({
  records: {
    id: 'archive',
    label: 'Archive',
    path: '/archive',
    description: 'Every record: on the map, in a list or along time.',
  },
  explore: { id: 'archive-map', label: 'Atlas', path: '/archive#map', parent: '/archive' },
  stories: { label: 'Reading' },
  collections: null,
  presidents: { parent: '/archive' },
  law: { parent: '/archive' },
  books: { parent: '/archive' },
  data: { parent: '/' },
  lives: { parent: '/data' },
  memorial: { parent: '/' },
});

const onWeb = (semantic: SemanticDestination): readonly SemanticDestination[] => {
  const route = WEB_ROUTES[semantic.id];
  if (route === null) return [];
  return [route === undefined ? semantic : { ...semantic, ...route }];
};

/** In catalog order, except that the Archive leads its own map view. */
const WEB_SEMANTIC: readonly SemanticDestination[] = allSemanticDestinations().flatMap(
  (semantic, _index, all) => {
    if (semantic.id === 'records') return [];
    if (semantic.id !== 'explore') return onWeb(semantic);
    return [...all.filter((other) => other.id === 'records').flatMap(onWeb), ...onWeb(semantic)];
  },
);

const DESTINATIONS: readonly Destination[] = WEB_SEMANTIC.map((semantic) => {
  const presentation = WEB_PRESENTATION[semantic.id] ?? {};
  const group = semantic.browsable ? FAMILY_GROUP.get(semantic.family) : undefined;
  return group === undefined
    ? { ...semantic, ...presentation }
    : { ...semantic, ...presentation, group };
});

/** The header's and the phone tab bar's three destinations, in order: Archive, Reading, Memorial.
 * Atlas (`/archive#map`) and Archive (`/archive`) are merged into one spatial Archive destination
 * with a collapsible side drawer. */
export const PRIMARY_NAV_IDS = ['archive', 'stories', 'memorial'] as const;

export function primaryNavDestinations(): readonly Destination[] {
  return PRIMARY_NAV_IDS.map((id) => {
    const found = DESTINATIONS.find((destination) => destination.id === id);
    if (!found) throw new Error(`primaryNavDestinations: ${id} is not in the registry`);
    return found;
  });
}

const DESTINATION_BY_PATH: ReadonlyMap<string, Destination> = new Map(
  DESTINATIONS.map((destination) => [destination.path, destination]),
);

const DESTINATION_BY_ID: ReadonlyMap<string, Destination> = new Map(
  DESTINATIONS.map((destination) => [destination.id, destination]),
);

/**
 * Parents for dynamic segments, longest prefix first. A record's parent is its catalog, which
 * is what makes "every record links back to the room that lists it" hold without any record page
 * knowing where it sits.
 */
export const DYNAMIC_PARENTS: readonly (readonly [string, string])[] = [
  ['/corrections/status/', '/corrections'],
  ['/stories/', '/stories'],
  ['/presidents/', '/presidents'],
  // A record's catalog is Records, on both the entity and the place address. It used to be the
  // door, on the theory that a reader most likely arrived from the map — but a breadcrumb states
  // where a page SITS, not how the reader got there, and the way back to a map selection is
  // return state, not hierarchy. With Records a top-level axis, the catalog that lists a record
  // is the honest parent.
  ['/place/', '/archive'],
  ['/invention/', '/archive'],
  ['/entity/', '/archive'],
  ['/books/', '/books'],
  ['/law/', '/law'],
  ['/data/', '/data'],
  ['/lives/', '/lives'],
];

/**
 * Trailing slashes and query strings never change a route's identity.
 *
 * Re-exported from the semantic catalog rather than reimplemented: web and native have to agree
 * on what counts as the same destination, or a deep link normalizes one way on the phone and
 * another on the site.
 */
export { normalizeDestinationPath };

export function destinationFor(pathname: string): Destination | undefined {
  // The Archive's map view is the one destination whose address carries a query.
  return (
    DESTINATION_BY_PATH.get(pathname) ?? DESTINATION_BY_PATH.get(normalizeDestinationPath(pathname))
  );
}

/** Lookup by catalog id. Paths can 308; the id is what a TOC or deep-link section keys on. */
export function destinationById(id: string): Destination | undefined {
  return DESTINATION_BY_ID.get(id);
}

/** Every destination, in registry order. */
export function allDestinations(): readonly Destination[] {
  return DESTINATIONS;
}

/** The destinations in one group, in registry order. */
export function destinationsInGroup(group: DestinationGroup): readonly Destination[] {
  return DESTINATIONS.filter((destination) => destination.group === group);
}

/**
 * Every browsable page off the axes: the same three groups as the editorial footer columns.
 * The axes themselves stay off this list; Find chrome lists them separately.
 */
export function browsableDestinations(): readonly Destination[] {
  return BROWSE_GROUPS.flatMap((group) => destinationsInGroup(group));
}

/** The card title: the verb form when there is one, the crumb label otherwise. */
export function cardTitleFor(destination: Destination): string {
  return destination.cardTitle ?? destination.label;
}

/** The parent path for any route, dynamic or not. `/` has none. */
export function parentPathFor(pathname: string): string | null {
  const path = normalizeDestinationPath(pathname);
  const known = DESTINATION_BY_PATH.get(path);
  if (known) return known.parent;

  for (const [prefix, parent] of DYNAMIC_PARENTS) {
    if (path.startsWith(prefix)) return parent;
  }

  // An unrecognized path is still somewhere: it hangs off Explore rather than off nothing.
  return path === '/' ? null : '/';
}

/**
 * The main menu and the footer columns, derived from one spec.
 *
 * Each section is a top-level menu item that links to its own main page; `items` is its panel
 * (empty means a plain link). `own` adds route prefixes that belong to the section without being
 * a panel link: a record's own page is the Archive's, and the old addresses redirect into it.
 * Active state and the phone tab bar read `navSectionFor`, so /presidents lights Archive here
 * and nowhere else needs to know why.
 */
export type NavLink = {
  readonly href: string;
  readonly label: string;
  readonly icon: DestinationIconId;
};

export type NavSection = {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly items: readonly NavLink[];
  readonly icon: DestinationIconId;
  /** Every path prefix whose pages (and children) make this section current. */
  readonly owns: readonly string[];
};

/** [destination id, label override]. */
type NavSpec = readonly [string, string?];

const NAV_SECTION_SPEC: readonly {
  readonly id: string;
  readonly items: readonly NavSpec[];
  readonly own?: readonly string[];
}[] = [
  {
    id: 'archive',
    items: [['archive', 'All records'], ['law'], ['books'], ['data'], ['lives']],
    own: ['/near', '/explore', '/records', '/entity', '/place', '/invention'],
  },
  {
    id: 'stories',
    items: [['stories', 'Essays & chapters'], ['presidents'], ['methodology'], ['about']],
    own: ['/faq', '/sources', '/errata'],
  },
  { id: 'memorial', items: [] },
];

const requireDestination = (id: string): Destination => {
  const found = DESTINATION_BY_ID.get(id);
  if (!found) throw new Error(`nav: ${id} is not in the registry`);
  return found;
};

const navLink = ([id, label]: NavSpec): NavLink => {
  const destination = requireDestination(id);
  return { href: destination.path, label: label ?? destination.label, icon: destination.icon };
};

const pathOnly = (path: string) => path.split(/[?#]/, 1)[0] ?? path;

export const NAV_SECTIONS: readonly NavSection[] = NAV_SECTION_SPEC.map((spec) => {
  const main = requireDestination(spec.id);
  const items = spec.items.map(navLink);
  // `/archive#map` shares the `/archive` pathname, so Atlas only claims its explicit `own` routes
  // (`/near`), while Archive owns `/archive` and its record/lens routes.
  const mainOwns = main.path.includes('#') ? [] : [main.path];
  return {
    id: spec.id,
    label: main.label,
    href: main.path,
    items,
    icon: main.icon,
    owns: [
      ...new Set(
        [...mainOwns, ...items.map((item) => item.href), ...(spec.own ?? [])].map(pathOnly),
      ),
    ],
  };
});

/** The section a page belongs to: its main page, a panel page, or a child route of either. */
export function navSectionFor(pathname: string): NavSection | null {
  const path = normalizeDestinationPath(pathOnly(pathname));
  return (
    NAV_SECTIONS.find((section) =>
      section.owns.some((owned) => path === owned || path.startsWith(`${owned}/`)),
    ) ?? null
  );
}

export type FooterNavItem = {
  readonly href: string;
  readonly label: string;
  readonly icon: DestinationIconId;
};

export type FooterColumn = {
  readonly title: string;
  readonly items: readonly FooterNavItem[];
};

function footerItem([id, label]: NavSpec): FooterNavItem {
  const destination = requireDestination(id);
  return { href: destination.path, label: label ?? destination.label, icon: destination.icon };
}

/** Four headed groups. A route joins the footer by being in a spec, so a redirect cannot linger. */
export function footerColumns(): readonly FooterColumn[] {
  const column = (title: string, specs: readonly NavSpec[]): FooterColumn => ({
    title,
    items: specs.map(footerItem),
  });
  return [
    column('Archive', [['archive', 'All records'], ['law'], ['books'], ['presidents']]),
    column('Reading and Data', [['stories'], ['data'], ['lives'], ['memorial']]),
    column('About', [['about'], ['faq'], ['methodology'], ['sources'], ['errata']]),
    column('Take part', [
      ['submit', 'Submit a lead'],
      ['corrections', 'Report an error'],
      ['support'],
    ]),
  ];
}

/**
 * Privacy and Terms, for the footer's fine-print row.
 *
 * They are deliberately not a fifth footer column. A policy page is not a place a reader browses
 * to, which is why both carry `browsable: false` and sit in the `policy` family rather than in a
 * navigable group -- putting them beside Law and Data would advertise them as reading. But they
 * were reachable from no chrome at all: `/privacy` was linked only from prose on `/support`, and
 * `/terms` from nothing, which is how a policy page ends up written and then never read.
 *
 * Read from the catalog rather than hardcoded, so a policy destination cannot exist without
 * appearing here and cannot be renamed in one place only.
 */
export function policyLinks(): readonly { readonly href: string; readonly label: string }[] {
  return semanticDestinationsInFamily('policy').map((destination) => ({
    href: destination.path,
    label: destination.label,
  }));
}

/**
 * The destinations the sitemap advertises, in registry order (SP-19).
 *
 * A route joins the sitemap by gaining `crawl` and leaves by losing it, so the sitemap cannot
 * drift from the site the way the old hand-kept list did — it listed `/history` twice, which put
 * a duplicate `<url>` in the XML, and went on listing it after `/history` became a redirect.
 */
export function crawlableDestinations(): readonly Destination[] {
  return DESTINATIONS.filter((destination) => destination.crawl !== undefined);
}

/** Whether this route asks to be left out of the index. Unknown routes are indexable. */
export function isNoIndexPath(pathname: string): boolean {
  return destinationFor(pathname)?.noIndex === true;
}

/**
 * Paths the coverage test requires an entry for: every classified route that is not a dynamic
 * detail page. Exported so `destination-registry.test.ts` and the sitemap read the same set.
 */
export function registryCoveragePaths(): readonly string[] {
  return CLASSIFIED_PATHS;
}
