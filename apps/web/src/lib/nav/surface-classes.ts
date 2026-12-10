/**
 * The surface class registry: which of the four rendered classes a public route belongs to.
 *
 * Design law: `docs/ui/archive/patterns-surface-classes.md` and `design-direction-v9-surfaces.md` §2.
 * Every public rendered route belongs to exactly one class, and the class is the single switch
 * that shell layout, plate posture, keyboard scope and the footer decision all read. Before this
 * module those decisions were made by roughly 25 `:has()` selectors keyed on marker classes a
 * route happened to set (`.ds-explore-stage`, `.ds-home-hero`), which is a rule that silently
 * stops applying the moment the markup changes.
 *
 * The class is resolved from the pathname here and emitted once, on the page-root wrapper in
 * `components/ShellPageTransition.tsx`, so it is present in the server-rendered HTML on first
 * paint. One emission point with an exhaustive table beats an attribute hand-copied onto two
 * dozen `<main>` elements: a new route that nobody classified fails `surface-classes.test.ts`
 * rather than quietly inheriting whatever the last author typed.
 *
 * Endpoints (redirects, JSON, feeds, crawler files) have no class. They render no chrome, so
 * `surfaceClassFor` returns `null` and nothing is emitted.
 *
 * `/` is the front page. A place is `/place/{slug}`.
 */
/**
 * The five rendered surface classes. Endpoints are represented by `null`.
 *
 * `door` is the front page (`/`): the map plate under the scroll scenes,
 * painted and never steered by hand. `instrument` remains in the type union for plate-posture
 * and legacy CSS, but no public route emits it.
 */
export type SurfaceClass = 'door' | 'instrument' | 'reading' | 'record' | 'utility';

/**
 * Exact-path membership. Checked before {@link SURFACE_CLASS_PREFIXES} so that a specific child
 * (`/stories/mosaic-credits` is Utility) can never be swallowed by its parent's prefix rule.
 */
const SURFACE_CLASS_BY_PATH: ReadonlyMap<string, SurfaceClass> = new Map([
  // The front page: the country at night, then one place (app/(night), redesign-2026-12.md).
  ['/', 'door'],

  // Reading: one scrolling column. The Archive is one too in both views.
  ['/archive', 'reading'],
  // The Archive's 4a addresses. Their pages stay so that switching the phase 4b redirects off
  // brings them back (`lib/redirects/archive-redirects.mjs`); see `UNLISTED_PATHS`.
  ['/explore', 'reading'],
  ['/records', 'reading'],
  ['/presidents', 'reading'],
  ['/stories', 'reading'],
  ['/books', 'reading'],
  ['/law', 'reading'],
  ['/data', 'reading'],
  // Lives Across the Decades: immersive cited decade world on /lives.
  ['/lives', 'reading'],
  ['/memorial', 'reading'],
  ['/about', 'reading'],
  ['/faq', 'reading'],
  ['/methodology', 'reading'],
  ['/sources', 'reading'],
  ['/errata', 'reading'],

  // Utility — task surfaces, finished and left.
  ['/stories/mosaic-credits', 'utility'],
  ['/corrections', 'utility'],
  ['/submit', 'utility'],
  ['/support', 'utility'],
  ['/privacy', 'utility'],
  ['/terms', 'utility'],
  ['/design-system', 'utility'],
]);

/**
 * Prefix membership for dynamic segments, longest first so `/corrections/status/…` resolves
 * before `/corrections/…` and `/stories/mosaic-credits` never reaches `/stories/`.
 */
const SURFACE_CLASS_PREFIXES: readonly (readonly [string, SurfaceClass])[] = [
  // No trailing slash: matches the receipt-lookup landing page itself (`/corrections/status`,
  // repo-vl155.2) as well as its `/corrections/status/[receiptCode]` child, both task
  // sub-surfaces of `/corrections` rather than rooms of their own — same treatment `[receiptCode]`
  // already had, kept off the exact-match table (and so out of `CLASSIFIED_PATHS`) on purpose:
  // the destination registry's coverage test requires every exact-classified route to carry its
  // own reader-facing card, which neither of these needs any more than the appeal/abuse forms do.
  ['/corrections/status', 'utility'],
  // `/corrections/appeal` and `/corrections/abuse` are API-only directories. Their forms render
  // inside the receipt status page, so classifying the directory paths would advertise chrome for
  // URLs that return 404.
  // Nearby shares the front page's night map; off the exact table for the same reason as above.
  ['/near', 'door'],
  ['/stories/', 'reading'],
  ['/presidents/', 'reading'],
  ['/data/', 'reading'],
  ['/lives/', 'reading'],
  ['/place/', 'record'],
  ['/invention/', 'record'],
  ['/entity/', 'record'],
  ['/books/', 'record'],
  ['/law/', 'record'],
];

/**
 * Public routes that render no chrome: redirects, JSON and text responses, feeds, crawler files.
 * Listed rather than inferred so the coverage test can assert the resolution map is complete —
 * a route that is neither classified nor declared an endpoint is an omission, not a default.
 */
export const ENDPOINT_ROUTES: readonly string[] = [
  '/facts',
  '/collections',
  '/search',
  '/map',
  '/history',
  '/explore/api',
  '/atlas/catalog',
  '/atlas/lights',
  '/search/api',
  '/locate/api',
  '/submit/api',
  '/corrections/api',
  '/corrections/abuse/api',
  '/corrections/appeal/api',
  '/corrections/status/api',
  '/api/request-integrity',
  '/errata/feed.json',
  '/errata/feed.xml',
  '/ai.txt',
  '/.well-known/security.txt',
  '/robots.txt',
  '/sitemap.xml',
  // Retired merged trust hub and its escape hatches. Thin redirect routes only.
  '/how-it-works',
  '/apparatus',
  '/law/browse',
  '/books/browse',
];

const ENDPOINT_ROUTE_SET = new Set(ENDPOINT_ROUTES);

/** Trailing slashes and query strings never change a route's class. */
function normalizePath(pathname: string): string {
  const withoutQuery = pathname.split('?')[0]?.split('#')[0] ?? '/';
  if (withoutQuery.length > 1 && withoutQuery.endsWith('/')) return withoutQuery.slice(0, -1);
  return withoutQuery || '/';
}

/**
 * Resolve a pathname to its surface class, or `null` for an endpoint or an unknown path.
 *
 * Unknown paths land on the 404, which is a Utility surface, so they resolve to `utility`
 * rather than to nothing: a reader who mistypes a URL still gets the utility chrome instead
 * of a page with no class and therefore no shell rules.
 *
 * `search` is accepted so older call sites keep compiling. It does not change the class:
 * `/` is always the door journey. `?atlas=1` is not a second home. `/explore` is door browse.
 */
export function surfaceClassFor(pathname: string, _search?: string): SurfaceClass | null {
  const path = normalizePath(pathname);

  // The staff console renders its own complete chrome (AdminAuthProvider + AdminShellChrome) from
  // a nested layout and is not one of the five public surfaces at all — null here, like an
  // endpoint, suppresses SiteShellHeader/SiteShellFooter without pretending /admin belongs to a
  // public class it does not.
  if (path === '/admin' || path.startsWith('/admin/')) return null;

  if (ENDPOINT_ROUTE_SET.has(path)) return null;

  const exact = SURFACE_CLASS_BY_PATH.get(path);
  if (exact) return exact;

  for (const [prefix, surface] of SURFACE_CLASS_PREFIXES) {
    if (path.startsWith(prefix)) return surface;
  }

  // `/_not-found` and anything genuinely unrecognized.
  return 'utility';
}

/** Classified so they render with chrome, but in no menu, footer, palette or sitemap. */
const UNLISTED_PATHS = new Set(['/explore', '/records']);

/** Every listed path with an explicit class, for the coverage test and the registry sweep. */
export const CLASSIFIED_PATHS: readonly string[] = [...SURFACE_CLASS_BY_PATH.keys()].filter(
  (path) => !UNLISTED_PATHS.has(path),
);

/**
 * The night surfaces (docs/ui/redesign-2026-12.md section 8): the living map is behind the page,
 * so the header, tab bar and footer stay on ink in both themes and the shell mounts the stage
 * (`SiteShellProviders`). A surface joins by being named here; when the last one has moved this
 * is every rendered surface and the list goes.
 */
const NIGHT_RECORD_PREFIXES = ['/place/', '/invention/', '/entity/', '/books/', '/law/'] as const;
const NIGHT_INDEX_PATHS = new Set(['/archive', '/stories', '/memorial', '/data']);
export const isNightPath = (pathname: string): boolean => {
  const path = normalizePath(pathname);
  return (
    path === '/' ||
    path === '/near' ||
    NIGHT_INDEX_PATHS.has(path) ||
    // A data figure. A story's own page is still on paper (`components/story/StoryDetail.tsx`).
    path.startsWith('/data/') ||
    NIGHT_RECORD_PREFIXES.some((prefix) => path.startsWith(prefix))
  );
};

/** Nearby fills the window and its map takes the gestures, so the document has no foot to scroll to. */
export const isFullWindowPath = (pathname: string): boolean => pathname === '/near';
