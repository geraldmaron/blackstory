/**
 * The web destination registry: the web app's presentation of the semantic destination catalog.
 *
 * TWO LAYERS, ONE TABLE. The product semantics (stable id, canonical label, canonical path,
 * parent, family, icon, public, browsable) live once in `@repo/public-contracts/destinations`,
 * where native and admin read them too. This file adds only what the web surface itself decides:
 * card copy, crawl facts, noindex, web-only Explore sub-views (`/archive#map` and `/near`), and
 * the unified four-pillar navigation and footer hierarchy.
 *
 * ONE TABLE, FIVE READERS: the breadcrumb chain, the header and phone menu, the site footer,
 * the command palette's Go section, and the sitemap. `destination-registry.test.ts` fails when a
 * route classified in `surface-classes.ts` has no entry here.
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
 * Rendered destination groups, mapped 1:1 from semantic families.
 *
 * - `find`: the four product pillars (`Explore`, `Law`, `Data`, `Read`).
 * - `reference`: companion reference catalogs (`Banned books`).
 * - `data`: companion data and biographical series (`Presidents`, `Lives`).
 * - `memorial`: quiet standalone memorial wall (P-01).
 * - `check`: trust and methodology pages (`About`, `Questions`, `Methodology`, `Source library`, `Errata`).
 * - `take-part`: reader participation forms (`Submit`, `Corrections`, `Support`).
 */
export const DESTINATION_GROUPS = [
  'find',
  'reference',
  'data',
  'memorial',
  'check',
  'take-part',
] as const;
export type DestinationGroup = (typeof DESTINATION_GROUPS)[number];

/** The semantic family each rendered group draws from. One family, one group, no overlap. */
const GROUP_FAMILY: Readonly<Record<DestinationGroup, DestinationFamily>> = Object.freeze({
  find: 'axis',
  reference: 'reference',
  data: 'data',
  memorial: 'memorial',
  check: 'trust',
  'take-part': 'participate',
});

/** The heading each group renders under. `find` has none. */
export const GROUP_HEADINGS: Readonly<Record<DestinationGroup, string | null>> = Object.freeze({
  find: null,
  reference: 'Reference',
  data: 'Data',
  memorial: 'Memorial',
  check: 'About',
  'take-part': 'Take part',
});

/** The non-axis browsable groups, in render order. */
export const BROWSE_GROUPS: readonly DestinationGroup[] = [
  'reference',
  'data',
  'memorial',
  'check',
  'take-part',
];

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
   * What sort of thing this destination is, for cards and summaries.
   */
  readonly kind?: string;
  /**
   * Crawl facts, present exactly when this route belongs in the sitemap.
   *
   * Absent means "do not advertise": either the route is an in-page hash view, or it is
   * deliberately kept out of the index. Both cases are commented at the entry.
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
  archive: {
    kind: 'INDEX',
    crawl: { changeFrequency: 'daily', priority: 0.9 },
  },
  // Not crawled: `/archive#map` is an in-page hash view of `/archive`, not a standalone URL.
  'archive-map': { kind: 'MAP' },
  near: {
    kind: 'NEARBY',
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
  stories: {
    kind: 'LONG FORM',
    crawl: { changeFrequency: 'weekly', priority: 0.8 },
  },

  books: {
    kind: 'CATALOG',
    crawl: { changeFrequency: 'weekly', priority: 0.6 },
  },
  hbcus: {
    kind: 'DIRECTORY',
    crawl: { changeFrequency: 'weekly', priority: 0.7 },
  },
  handbook: {
    kind: 'HANDBOOK',
    crawl: { changeFrequency: 'weekly', priority: 0.7 },
  },
  presidents: {
    kind: 'SERIES',
    crawl: { changeFrequency: 'weekly', priority: 0.7 },
  },
  lives: {
    kind: 'TIMELINE',
    crawl: { changeFrequency: 'monthly', priority: 0.6 },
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

  // Product policy. Reachable from the footer's policy row and phone menu; not a browsable card.
  privacy: { crawl: { changeFrequency: 'monthly', priority: 0.3 } },
  terms: { crawl: { changeFrequency: 'monthly', priority: 0.3 } },

  'mosaic-credits': { crawl: { changeFrequency: 'monthly', priority: 0.2 } },
  // No `crawl`: a fixture gallery is not a page a reader should arrive at from a search result.
  // `noIndex` says so in the page's own head, where a crawler will actually read it.
  'design-system': { noIndex: true },
});

/**
 * Web-only Explore sub-views anchored to `/archive`. All canonical product destinations live in
 * `@repo/public-contracts/destinations` with zero path overrides here.
 */
const WEB_EXPLORE_VIEWS: readonly SemanticDestination[] = [
  {
    id: 'archive-map',
    label: 'Atlas map',
    path: '/archive#map',
    parent: '/archive',
    family: 'utility',
    icon: 'explore',
    isPublic: true,
    browsable: false,
    description: 'The map.',
  },
  {
    id: 'near',
    label: 'Near me',
    path: '/near',
    parent: '/archive',
    family: 'utility',
    icon: 'precision',
    isPublic: true,
    browsable: false,
    description: 'Find sourced records nearest to you or any U.S. town.',
  },
];

export type Destination = SemanticDestination &
  WebPresentation & { readonly group?: DestinationGroup };

const FAMILY_GROUP = new Map<DestinationFamily, DestinationGroup>(
  (Object.keys(GROUP_FAMILY) as DestinationGroup[]).map((group) => [GROUP_FAMILY[group], group]),
);

/**
 * Every rendered public route, directly from the shared semantic catalog plus web's Explore
 * sub-views (`/archive#map`, `/near`).
 */
const DESTINATIONS: readonly Destination[] = [
  ...allSemanticDestinations(),
  ...WEB_EXPLORE_VIEWS,
].map((semantic) => {
  const presentation = WEB_PRESENTATION[semantic.id] ?? {};
  const group = semantic.browsable ? FAMILY_GROUP.get(semantic.family) : undefined;
  return group === undefined
    ? { ...semantic, ...presentation }
    : { ...semantic, ...presentation, group };
});

const DESTINATION_BY_PATH: ReadonlyMap<string, Destination> = new Map(
  DESTINATIONS.map((destination) => [destination.path, destination]),
);

const DESTINATION_BY_ID: ReadonlyMap<string, Destination> = new Map(
  DESTINATIONS.map((destination) => [destination.id, destination]),
);

/**
 * Parents for dynamic segments, longest prefix first. A record's parent is its catalog, which
 * makes every record link back to the room that lists it without any record page hardcoding it.
 */
export const DYNAMIC_PARENTS: readonly (readonly [string, string])[] = [
  ['/corrections/status/', '/corrections'],
  ['/stories/', '/stories'],
  ['/presidents/', '/presidents'],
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
 * Re-exported from the semantic catalog rather than reimplemented so web and native always agree.
 */
export { normalizeDestinationPath };

export function destinationFor(pathname: string): Destination | undefined {
  // `/archive#map` carries a fragment, so check exact path before stripping query/hash.
  return (
    DESTINATION_BY_PATH.get(pathname) ?? DESTINATION_BY_PATH.get(normalizeDestinationPath(pathname))
  );
}

/** Lookup by catalog id. Paths can redirect; the id is what deep-link specs key on. */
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
 * Every browsable destination in the catalog (pillars, companions, Memorial, trust, take part).
 */
export function browsableDestinations(): readonly Destination[] {
  return DESTINATIONS.filter((destination) => destination.browsable);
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

  return path === '/' ? null : '/';
}

/**
 * The main menu, phone menu, and footer columns, derived from one four-pillar spec.
 *
 * Top-level desktop header holds ONLY the four product pillars plus quiet standalone Memorial:
 * 1. Explore (`/archive`)
 * 2. Reference (`/law`)
 * 3. Data (`/data`)
 * 4. Read (`/stories`)
 * 5. Memorial (`/memorial`, quiet P-01)
 *
 * About/Trust, Take part, and Policy live in the Footer and Phone Menu Sheet rather than
 * competing with the archive pillars in the desktop header.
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

/** [destination id, optional label override, optional icon override]. */
type NavSpec = readonly [string, string?, DestinationIconId?];

const NAV_SECTION_SPEC: readonly {
  readonly id: string;
  readonly destinationId: string;
  readonly label?: string;
  readonly items: readonly NavSpec[];
  readonly own?: readonly string[];
}[] = [
  {
    id: 'explore',
    destinationId: 'archive',
    items: [
      ['archive', 'All records', 'records'],
      ['archive-map', 'Atlas map'],
      ['near', 'Near me'],
    ],
    own: ['/archive', '/near', '/explore', '/records', '/entity', '/place', '/invention'],
  },
  {
    id: 'reference',
    destinationId: 'law',
    label: 'Reference',
    items: [['law'], ['books'], ['hbcus'], ['handbook']],
    own: ['/law', '/books', '/hbcus', '/handbook'],
  },
  {
    id: 'data',
    destinationId: 'data',
    items: [['data', 'Data & indicators'], ['presidents'], ['lives']],
    own: ['/data', '/presidents', '/lives'],
  },
  {
    id: 'stories',
    destinationId: 'stories',
    items: [],
    own: ['/stories', '/authors'],
  },
  {
    id: 'memorial',
    destinationId: 'memorial',
    items: [],
    own: ['/memorial'],
  },
];

const requireDestination = (id: string): Destination => {
  const found = DESTINATION_BY_ID.get(id);
  if (!found) throw new Error(`nav: ${id} is not in the registry`);
  return found;
};

const navLink = ([id, label, icon]: NavSpec): NavLink => {
  const destination = requireDestination(id);
  return {
    href: destination.path,
    label: label ?? destination.label,
    icon: icon ?? destination.icon,
  };
};

const pathOnly = (path: string) => path.split(/[?#]/, 1)[0] ?? path;

export const NAV_SECTIONS: readonly NavSection[] = NAV_SECTION_SPEC.map((spec) => {
  const main = requireDestination(spec.destinationId);
  const items = spec.items.map(navLink);
  const mainOwns = main.path.includes('#') ? [] : [main.path];
  return {
    id: spec.id,
    label: spec.label ?? main.label,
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

function footerItem([id, label, icon]: NavSpec): FooterNavItem {
  const destination = requireDestination(id);
  return {
    href: destination.path,
    label: label ?? destination.label,
    icon: icon ?? destination.icon,
  };
}

const SUPPORTING_FOOTER_SPECS: readonly {
  readonly title: string;
  readonly specs: readonly NavSpec[];
}[] = [
  {
    title: 'About',
    specs: [['about'], ['faq'], ['methodology'], ['sources'], ['errata']],
  },
  {
    title: 'Take part',
    specs: [['submit', 'Submit a lead'], ['corrections', 'Report an error'], ['support']],
  },
];

/**
 * Four headed groups aligned with the four-pillar header and quiet standalone Memorial:
 * 1. Explore & Reference
 * 2. Data & Read (with Memorial held quietly at the end per P-01)
 * 3. About (Trust)
 * 4. Take part (Participate)
 */
export function footerColumns(): readonly FooterColumn[] {
  const column = (title: string, specs: readonly NavSpec[]): FooterColumn => ({
    title,
    items: specs.map(footerItem),
  });
  return [
    column('Explore & Reference', [
      ['archive', 'All records', 'records'],
      ['archive-map', 'Atlas map'],
      ['near', 'Near me'],
      ['law'],
      ['books'],
      ['hbcus'],
      ['handbook'],
    ]),
    column('Data & Read', [
      ['data', 'Data & indicators'],
      ['presidents'],
      ['lives'],
      ['stories'],
      ['memorial'],
    ]),
    ...SUPPORTING_FOOTER_SPECS.map((group) => column(group.title, group.specs)),
  ];
}

/**
 * Supporting sections shown below the four pillars and Memorial in `PhoneMenuSheet`:
 * the exact same About (Trust) and Take part groups rendered by `SiteFooter`.
 */
export function phoneSupportingColumns(): readonly FooterColumn[] {
  return SUPPORTING_FOOTER_SPECS.map((group) => ({
    title: group.title,
    items: group.specs.map(footerItem),
  }));
}

/**
 * Privacy and Terms, for the footer's fine-print row and phone menu utility footer.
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
 * The destinations the sitemap advertises, in registry order.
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
