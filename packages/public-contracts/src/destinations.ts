/**
 * The semantic destination catalog: every public BlackStory destination, once, as product
 * meaning rather than platform layout.
 *
 * WHY THIS IS A CONTRACT. A destination's canonical path is an external commitment. It is the
 * URL a reader bookmarks, the URL a crawler indexes, the deep link a native build registers with
 * the OS, and the link the admin console hands an operator. One table with one canonical path per
 * destination makes that class of drift a test failure instead of a habit.
 *
 * WHAT LIVES HERE. Product semantics only: the stable id, the canonical label, the canonical web
 * path, the legacy aliases that must keep resolving, the semantic family, the semantic icon id,
 * whether the destination is public, and whether it participates in browse and search.
 *
 * WHAT DOES NOT LIVE HERE. Anything a platform decides for itself: menu position, tab order,
 * desktop versus phone presentation, React or React Native components, Expo Router or Next.js
 * route files, CSS classes, card copy, crawl priorities. Web composes primary nav, the footer,
 * breadcrumbs, the palette and the sitemap from this table; native composes tabs, Utility/More
 * and deep-link normalization from it; admin composes public links from it. A field that only
 * one platform can act on is that platform's business, not this table's.
 *
 * ICON IDS are semantic, never glyph names. `records` is the id; whether that renders as an
 * Ionicon, an SF Symbol or an inline SVG is the platform's choice. See `DestinationIconId`.
 */

/**
 * The four product pillars plus the door, in the order a reader meets them.
 *
 * These are distinct jobs, not a route-count optimization:
 * - `door`: what BlackStory is, and why to enter the archive.
 * - `explore`: every record in one searchable spatial and chronological archive (`/archive`).
 * - `reference`: primary legal statutes, rulings and documented book challenges (`/law`, `/books`).
 * - `data`: national statistical series, presidential records and census timelines (`/data`, `/presidents`, `/lives`).
 * - `stories`: evidence-supported historical narrative (`/stories`).
 */
export const PRODUCT_AXES = ['door', 'explore', 'reference', 'data', 'stories'] as const;
export type ProductAxis = (typeof PRODUCT_AXES)[number];

/**
 * What sort of destination this is. Families group navigation panels, the footer and native
 * drawers; they reflect the reader's question rather than an internal taxonomy.
 *
 * - `axis`: a top-level product pillar (or the door).
 * - `reference`: companion reference catalogs beside Law (`/books`).
 * - `data`: companion data and biographical series under Data (`/presidents`, `/lives`).
 * - `memorial`: quiet standalone memorial wall (P-01), never merged into a collections grid.
 * - `trust`: how the archive decides, the source library, and what it got wrong.
 * - `participate`: how a reader adds to it or corrects it.
 * - `policy`: BlackStory's own product policy. Never historical Law; see `/law` versus
 *   `/privacy` in `LEGACY_ALIASES`, and the note on `/legal` there.
 * - `record`: a detail surface for one archival record.
 * - `utility`: a task or reference surface that is a real destination but not somewhere a
 *   reader is sent browsing.
 */
export const DESTINATION_FAMILIES = [
  'axis',
  'reference',
  'data',
  'memorial',
  'trust',
  'participate',
  'policy',
  'record',
  'utility',
] as const;
export type DestinationFamily = (typeof DESTINATION_FAMILIES)[number];

/**
 * The semantic icon vocabulary (one meaning per id, chosen once).
 *
 * Platforms map these to actual glyphs. Nothing outside a platform's icon adapter may name an
 * Ionicon, an SF Symbol or a Font Awesome glyph, which prevents two surfaces from drawing
 * different pictures for the same idea.
 */
export const DESTINATION_ICON_IDS = [
  // wayfinding
  'home',
  'explore',
  'handbook',
  'stories',
  'records',
  'more',
  'search',
  'filter',
  'external',
  'disclosure',
  'collection',
  // evidence
  'evidence',
  'source',
  'precision',
  'correction',
  'time',
  // entity kinds
  'person',
  'place',
  'school',
  'institution',
  'organization',
  'event',
  'law',
  'case',
  'movement',
  'publication',
  'artifact',
  // reference, data, memorial and supporting pages
  'data',
  'books',
  'memorial',
  'about',
  'questions',
  'methodology',
  'errata',
  'submit',
  'support',
  'privacy',
  'terms',
  'design',
] as const;
export type DestinationIconId = (typeof DESTINATION_ICON_IDS)[number];

export type SemanticDestination = {
  /** Stable across renames and route moves. Platforms key their adapters on this, not on path. */
  readonly id: string;
  /** The canonical public label. Short: it appears mid-sentence in a breadcrumb chain. */
  readonly label: string;
  /** The one canonical web path. Product code generates this and never an alias. */
  readonly path: string;
  /** The canonical parent for breadcrumb chains. `null` only for the door. */
  readonly parent: string | null;
  readonly family: DestinationFamily;
  /** Present exactly when {@link SemanticDestination.family} is `axis`. */
  readonly axis?: ProductAxis;
  readonly icon: DestinationIconId;
  /** False for surfaces that render but are deliberately not advertised to readers. */
  readonly isPublic: boolean;
  /** Whether a reader browsing or searching the site should be offered this destination. */
  readonly browsable: boolean;
  /**
   * One line, shared across platforms. Two lines is a summary, and a card is not a summary.
   * Absent when the platforms genuinely say different things (a phone row and a desktop card
   * have different room), in which case each platform owns its own copy.
   */
  readonly description?: string;
};

/**
 * Every public destination, in product order: the door and four pillars first, then companion
 * reference and data destinations, the quiet standalone Memorial, trust pages, participation
 * forms, policies, and utilities.
 *
 * PARENTS ENCODE THE REAL SHIPPED ROUTES. Every pillar parents to the door. Banned books also
 * parents to the door so breadcrumbs read "Home / Banned books / ..." without inventing a dead
 * `/reference` route. Presidents and Lives parent to `/data`. Memorial stands alone off the door.
 * Trust pages and forms parent to About.
 */
const DESTINATIONS: readonly SemanticDestination[] = [
  /* ---------- the door and four pillars ---------- */
  {
    id: 'home',
    label: 'Home',
    path: '/',
    parent: null,
    family: 'axis',
    axis: 'door',
    icon: 'home',
    isPublic: true,
    browsable: false,
  },
  {
    id: 'archive',
    label: 'Explore',
    path: '/archive',
    parent: '/',
    family: 'axis',
    axis: 'explore',
    icon: 'explore',
    isPublic: true,
    browsable: true,
    description: 'Every record: on the map, in a list or along time.',
  },
  {
    id: 'law',
    label: 'Law',
    path: '/law',
    parent: '/',
    family: 'axis',
    axis: 'reference',
    icon: 'law',
    isPublic: true,
    browsable: true,
    description:
      'The statutes and rulings that shaped what could be built, owned, attended and voted for.',
  },
  {
    id: 'data',
    label: 'Data',
    path: '/data',
    parent: '/',
    family: 'axis',
    axis: 'data',
    icon: 'data',
    isPublic: true,
    browsable: true,
    description:
      'National series with their sources attached, and a plain account of what each one can’t tell you.',
  },
  {
    id: 'stories',
    label: 'Read',
    path: '/stories',
    parent: '/',
    family: 'axis',
    axis: 'stories',
    icon: 'stories',
    isPublic: true,
    browsable: true,
    description: 'Long reads that make an argument and name the records they rest on.',
  },

  /* ---------- reference companions ---------- */
  {
    id: 'books',
    label: 'Banned books',
    path: '/books',
    parent: '/',
    family: 'reference',
    icon: 'books',
    isPublic: true,
    browsable: true,
    description:
      'Documented challenges to books. Each one is recorded as a challenge, and nobody here rules on the book.',
  },
  {
    id: 'hbcus',
    label: 'HBCUs',
    path: '/hbcus',
    parent: '/',
    family: 'reference',
    icon: 'school',
    isPublic: true,
    browsable: true,
    description:
      'All 102 federally designated Historically Black Colleges and Universities from NCES IPEDS, linked to archive records.',
  },
  {
    id: 'handbook',
    label: 'Handbook',
    path: '/handbook',
    parent: '/',
    family: 'reference',
    icon: 'handbook',
    isPublic: true,
    browsable: true,
    description:
      'Primary-sourced claim checks, discussion briefs, curated facts, and self-paced place checks.',
  },

  /* ---------- data companions ---------- */
  {
    id: 'presidents',
    label: 'Presidents',
    path: '/presidents',
    parent: '/data',
    family: 'data',
    icon: 'institution',
    isPublic: true,
    browsable: true,
    description:
      'Every president, in order, on slavery, civil rights and Black Americans, with the sources for each line.',
  },
  {
    id: 'lives',
    label: 'Lives',
    path: '/lives',
    parent: '/data',
    family: 'data',
    icon: 'person',
    isPublic: true,
    browsable: true,
    description:
      'Class and living conditions by race, decade by decade, straight from published census tables.',
  },

  /* ---------- quiet standalone memorial (P-01) ---------- */
  {
    id: 'memorial',
    label: 'Memorial',
    path: '/memorial',
    parent: '/',
    family: 'memorial',
    icon: 'memorial',
    isPublic: true,
    browsable: true,
    description: 'Names, held quietly. No images of harm, and no count kept like a score.',
  },

  /* ---------- understand / trust ---------- */
  {
    id: 'about',
    label: 'About',
    path: '/about',
    parent: '/',
    family: 'trust',
    icon: 'about',
    isPublic: true,
    browsable: true,
    description: 'What this is for, who it’s for, and what it won’t do.',
  },
  {
    id: 'faq',
    label: 'Questions',
    path: '/faq',
    parent: '/about',
    family: 'trust',
    icon: 'questions',
    isPublic: true,
    browsable: true,
    description:
      'Who runs this, how AI is and isn’t used, what a grade means, and what to do when a record is wrong.',
  },
  {
    id: 'methodology',
    label: 'Methodology',
    path: '/methodology',
    parent: '/about',
    family: 'trust',
    icon: 'methodology',
    isPublic: true,
    browsable: true,
    description:
      'How a record gets in, what the evidence grades mean, and why a point is never drawn sharper than its source.',
  },
  {
    id: 'sources',
    label: 'Source library',
    path: '/sources',
    parent: '/about',
    family: 'trust',
    icon: 'source',
    isPublic: true,
    browsable: true,
    description:
      'The publishers a public claim traces to, and how a URL becomes a citation on a record.',
  },
  {
    id: 'errata',
    label: 'Errata',
    path: '/errata',
    parent: '/about',
    family: 'trust',
    icon: 'errata',
    isPublic: true,
    browsable: true,
    description: 'The mistakes the archive found and fixed, published where you can see them.',
  },

  /* ---------- take part ---------- */
  {
    id: 'submit',
    label: 'Submit',
    path: '/submit',
    parent: '/about',
    family: 'participate',
    icon: 'submit',
    isPublic: true,
    browsable: true,
    description:
      'Point the archive at something it missed. Every lead gets reviewed before anything is published.',
  },
  {
    id: 'corrections',
    label: 'Corrections',
    path: '/corrections',
    parent: '/about',
    family: 'participate',
    icon: 'correction',
    isPublic: true,
    browsable: true,
    description: 'Tell the archive it’s wrong. You get a receipt code and a tracked outcome.',
  },
  {
    id: 'support',
    label: 'Support',
    path: '/support',
    parent: '/about',
    family: 'participate',
    icon: 'support',
    isPublic: true,
    browsable: true,
    description: 'How to get an answer, and how long it should take.',
  },

  /* ---------- product policy ----------
   * Policy is not Law. `/law` is historical statute and ruling; `/privacy` is what BlackStory
   * does with a reader's data. They are different domains with different readers, and the old
   * `/legal` name is why a policy link could land in historical Law.
   */
  {
    id: 'privacy',
    label: 'Privacy',
    path: '/privacy',
    parent: '/about',
    family: 'policy',
    icon: 'privacy',
    isPublic: true,
    browsable: false,
    description: 'What this archive collects, what it doesn’t, and how to ask.',
  },
  {
    id: 'terms',
    label: 'Terms',
    path: '/terms',
    parent: '/about',
    family: 'policy',
    icon: 'terms',
    isPublic: true,
    browsable: false,
    description: 'What using this app means, and what it doesn’t promise.',
  },

  /* ---------- real destinations, not somewhere a reader is sent browsing ---------- */
  {
    id: 'mosaic-credits',
    label: 'Mosaic credits',
    path: '/stories/mosaic-credits',
    parent: '/stories',
    family: 'utility',
    icon: 'source',
    isPublic: true,
    browsable: false,
  },
  {
    id: 'design-system',
    label: 'Design system',
    path: '/design-system',
    parent: '/about',
    family: 'utility',
    icon: 'design',
    isPublic: false,
    browsable: false,
  },
];

/**
 * Legacy public addresses that must keep resolving, mapped in one hop to the canonical
 * destination that now owns their meaning.
 *
 * EXTERNAL ONLY. A reader's bookmark, an inbound link and a published deep link are external
 * contracts; internal product code generates canonical paths and nothing else. Platforms turn
 * this table into their own redirect mechanism (Next config/proxy rules on web, deep-link
 * normalization on native) so an alias cannot be honored on one platform and dead on the other.
 */
export const LEGACY_ALIASES: readonly {
  readonly from: string;
  readonly to: string;
  /** Why the old address meant this destination. Never omit: an unexplained alias cannot be audited. */
  readonly because: string;
  /** True when the alias also covers child paths (`/chapters/:slug`). */
  readonly subtree: boolean;
}[] = [
  {
    from: '/chapters',
    to: '/stories',
    because: 'A chapter is one editorial kind of Story, not its own surface. Slugs carry over 1:1.',
    subtree: true,
  },
  {
    from: '/articles',
    to: '/stories',
    because: 'The short editorial kind, published as Entries under the one Stories index.',
    subtree: true,
  },
  {
    from: '/topics',
    to: '/stories',
    because: 'A topic is a Story browse facet, not a parallel content tree.',
    subtree: true,
  },
  {
    from: '/themes',
    to: '/stories',
    because: 'A theme is a Story tag and collection, not a parallel content tree.',
    subtree: true,
  },
  {
    from: '/myths',
    to: '/stories',
    because:
      'A myth correction is a narrative evidence format (claim, why it is repeated, what the record shows), so it is a Story. It is NOT Methodology: that answers how the archive knows, not whether a historical claim is true.',
    subtree: true,
  },
  {
    from: '/explore',
    to: '/archive',
    because:
      'The spatial map and searchable record catalog merged into one Archive surface at `/archive`. Exact match only so `/explore/api` keeps answering.',
    subtree: false,
  },
  {
    from: '/records',
    to: '/archive',
    because:
      'The archive index moved to `/archive`, where list, timeline and map share one address.',
    subtree: false,
  },
  {
    from: '/search',
    to: '/archive',
    because:
      'Search is a capability of the archive, not a parallel ontology. Value transform: `q` must survive. Exact match only so `/search/api` keeps answering.',
    subtree: false,
  },
  {
    from: '/history',
    to: '/archive',
    because:
      'History was find-in-time over the archive. Chronology survives as an era facet on `/archive`. Value transform: `decade` becomes `era`. Exact match only so `/history/api` keeps answering.',
    subtree: false,
  },
  {
    from: '/facts',
    to: '/archive',
    because: 'Quick facts duplicated the record index rather than being a second archive.',
    subtree: true,
  },
  {
    from: '/inventions',
    to: '/archive',
    because: 'The inventions lens is a kind filter (`?kind=inventions`) on the unified Archive.',
    subtree: false,
  },
  {
    from: '/collections',
    to: '/archive',
    because:
      'The former collections hub was replaced by the four pillars and Archive lenses; inbound links land on `/archive` in one hop.',
    subtree: false,
  },
  {
    from: '/library',
    to: '/archive',
    because:
      'Library was the first name for the hub whose catalogs now live under the pillars and Archive.',
    subtree: false,
  },
  {
    from: '/rooms',
    to: '/archive',
    because:
      'Rooms mixed catalogs with trust pages and forms. Catalog links land on `/archive` while trust pages hang off About and the footer.',
    subtree: false,
  },
  {
    from: '/locate',
    to: '/archive',
    because:
      'Location lookup folded into the Archive place finder (`/archive#map-find`). Exact match only so `/locate/api` keeps answering.',
    subtree: false,
  },
  {
    from: '/map',
    to: '/',
    because: 'Map is the front-page Door journey.',
    subtree: false,
  },
  {
    from: '/story',
    to: '/',
    because: 'The trial retelling route became the front-page Door journey.',
    subtree: false,
  },
  {
    from: '/exhibits',
    to: '/data',
    because:
      'Standalone web exhibits resolve into the Data pillar. Exact match only so static `/exhibits/*` media assets stay untouched.',
    subtree: false,
  },
  {
    from: '/legal',
    to: '/law',
    because:
      'The old `/legal` tree was historical legal reference, which is Law. Product policy was never under it; `/privacy` has always been its own address and must never be routed here.',
    subtree: true,
  },
  {
    from: '/apparatus',
    to: '/about',
    because:
      'Apparatus was an internal jargon slug for a merged trust hub. Trust is back to individual rooms; About is the honest default landing. Query-aware hops (`?s=data|law|...`) are handled by the thin `/apparatus` and `/how-it-works` redirect routes.',
    subtree: false,
  },
  {
    from: '/how-it-works',
    to: '/about',
    because:
      'How it works was a single-room merge of About, Methodology, Data, Law and Banned books. Those are individual rooms again. Bare `/how-it-works` lands on About; `?s=` section focus is handled by the thin redirect route.',
    subtree: false,
  },
  {
    from: '/law/browse',
    to: '/law',
    because:
      'Law browse tools live on `/law` itself; `/law/browse` was an escape hatch from the merged hub.',
    subtree: false,
  },
  {
    from: '/books/browse',
    to: '/books',
    because:
      'Banned-books browse tools live on `/books` itself; `/books/browse` was an escape hatch from the merged hub.',
    subtree: false,
  },
];

const BY_PATH: ReadonlyMap<string, SemanticDestination> = new Map(
  DESTINATIONS.map((destination) => [destination.path, destination]),
);
const BY_ID: ReadonlyMap<string, SemanticDestination> = new Map(
  DESTINATIONS.map((destination) => [destination.id, destination]),
);

/** Every semantic destination, in product order. */
export function allSemanticDestinations(): readonly SemanticDestination[] {
  return DESTINATIONS;
}

export function semanticDestinationById(id: string): SemanticDestination | undefined {
  return BY_ID.get(id);
}

export function semanticDestinationByPath(path: string): SemanticDestination | undefined {
  return BY_PATH.get(normalizeDestinationPath(path));
}

/** The destinations in one family, in product order. */
export function semanticDestinationsInFamily(
  family: DestinationFamily,
): readonly SemanticDestination[] {
  return DESTINATIONS.filter((destination) => destination.family === family);
}

/**
 * The four product pillars a platform builds primary navigation from, in order:
 * Explore (`/archive`), Law (`/law`), Data (`/data`), and Read (`/stories`).
 *
 * The door is deliberately absent: it is reached through the brand lockup, not through a nav
 * item, on every platform. Memorial stands apart as its own quiet destination (P-01).
 */
export function primaryAxes(): readonly SemanticDestination[] {
  return (['explore', 'reference', 'data', 'stories'] as const).map((axis) => {
    const found = DESTINATIONS.find((destination) => destination.axis === axis);
    /* istanbul ignore next -- the table above is exhaustive; this is a load-bearing assert. */
    if (!found) throw new Error(`primaryAxes: no destination for axis "${axis}"`);
    return found;
  });
}

/** Trailing slashes and query strings never change a destination's identity. */
export function normalizeDestinationPath(pathname: string): string {
  const withoutQuery = pathname.split('?')[0]?.split('#')[0] ?? '/';
  if (withoutQuery.length > 1 && withoutQuery.endsWith('/')) return withoutQuery.slice(0, -1);
  return withoutQuery || '/';
}

/**
 * The canonical destination for a possibly-legacy path, or `null` when the path is not an alias.
 *
 * Query values are the caller's problem: `/history?decade=1960` and `/search?q=tulsa` both carry
 * state a config-level redirect cannot read, which is why those two aliases are annotated with
 * their value transforms above and are implemented as routes rather than as rules.
 */
export function canonicalPathForLegacy(pathname: string): string | null {
  const path = normalizeDestinationPath(pathname);
  for (const alias of LEGACY_ALIASES) {
    if (path === alias.from) return alias.to;
    if (alias.subtree && path.startsWith(`${alias.from}/`)) return alias.to;
  }
  return null;
}

/** True when a path is a legacy alias rather than a canonical destination. */
export function isLegacyPath(pathname: string): boolean {
  return canonicalPathForLegacy(pathname) !== null;
}

/**
 * Story collections that are their own destination rather than part of Stories, keyed by the
 * story projection's `collection.id`. A set of uniform entries with a natural order (the
 * presidents, by term) is browsed, not read start to finish, so its entries live under the
 * collection's own path. Web routing, the public API's `webPath` and native routing all read this
 * one table. The slug namespace is shared, so a member has exactly one canonical address.
 */
export const STORY_COLLECTION_PATHS: Readonly<Record<string, string>> = Object.freeze({
  presidents: '/presidents',
});

/** The base path a story lives under: its collection's own path, or `/stories`. */
export function storyBasePathFor(collectionId: string | undefined): string {
  return (collectionId !== undefined && STORY_COLLECTION_PATHS[collectionId]) || '/stories';
}

/** The one canonical site path for a story or collection entry. */
export function storyPath(slug: string, collectionId?: string): string {
  return `${storyBasePathFor(collectionId)}/${slug}`;
}
