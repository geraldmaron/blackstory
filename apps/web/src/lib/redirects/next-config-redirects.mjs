/**
 * The site's permanent redirect table, kept out of `next.config.mjs` so it can be imported and
 * asserted as data rather than regexed as config source text.
 *
 * Every rule is `permanent: true`, which Next emits as a 308. A chain costs a reader two round
 * trips and splits a crawler's link equity across both hops. `redirect-table.test.ts` fails when
 * any rule's destination is itself the source of another rule.
 *
 * ORDER IS SEMANTIC. Next matches top to bottom, so every specific rule must precede the
 * catch-all for its family (`/stories/mosaic-credits` before `/stories/:path*`, `/topics/:slug`
 * before `/topics/:path*`, the generated theme aliases before `/themes/:path*`).
 *
 * NOT HERE, deliberately:
 * - `/search` has no rule, so the proxy and filesystem route map its params onto `/archive` in
 *   one hop. A config rule cannot read a query value, and `q` has to survive.
 * - `/history` has no rule for the same reason: it maps `decade` to `era`, which is a value
 *   transform. A config rule would match first and leave no later hook, so the route stays.
 * - `/exhibits/:slug` uses a single-segment `:slug`, never `:path*`: the 87+ shipped WebP
 *   exhibit stills live under `public/exhibits/<dir>/<file>.webp` (two segments), and a `:path*`
 *   rule would run before static file serving and redirect every exhibit image.
 */

import { buildThemeAliasRedirects } from './theme-alias-table.mjs';

/**
 * @returns {ReadonlyArray<{ source: string, destination: string, permanent: boolean }>}
 */
export function redirectsForNextConfig() {
  return [
    // Every legacy publication surface folds into /stories, the single long-form index.
    // A chapter is now one kind of story rather than its own surface, so /chapters
    // redirects here too; detail slugs carry over 1:1 because the slug namespace is shared.
    { source: '/chapters/mosaic-credits', destination: '/stories/mosaic-credits', permanent: true },
    { source: '/chapters/:slug', destination: '/stories/:slug', permanent: true },
    { source: '/chapters', destination: '/stories', permanent: true },
    { source: '/articles/:slug', destination: '/stories/:slug', permanent: true },
    { source: '/articles', destination: '/stories', permanent: true },

    { source: '/themes', destination: '/stories', permanent: true },
    // Generated from THEME_CHAPTER_SLUGS — the same table `theme-impact/source.ts` builds its
    // in-app hrefs from, so a new chapter cannot land with a stale redirect behind it.
    ...buildThemeAliasRedirects(),
    { source: '/themes/:path*', destination: '/stories', permanent: true },

    { source: '/topics', destination: '/stories', permanent: true },
    { source: '/topics/:slug', destination: '/stories?tag=:slug', permanent: true },
    { source: '/topics/:path*', destination: '/stories', permanent: true },

    // Relational evidence exhibits live on `/data#exhibits`. Keep the child matcher single-segment
    // (`:slug`, never `:path*`) so static exhibit stills in `public/exhibits/<dir>/<file>.webp`
    // keep serving directly.
    { source: '/exhibits', destination: '/data#exhibits', permanent: true },
    { source: '/exhibits/:slug', destination: '/data#exhibits', permanent: true },

    // Lives consolidated from three routes (`/lives`, `/lives/explorer`, `/lives/[region]`) into
    // one `/lives` surface with an in-page `#appendix` tab. Using a hash keeps query normalization
    // on `/lives` from triggering a second redirect hop.
    { source: '/lives/explorer', destination: '/lives#appendix', permanent: true },
    { source: '/lives/:region', destination: '/lives#appendix', permanent: true },

    // Straight to the record index. Routing /facts through /history instead would be a chain,
    // because /history resolves to /archive too.
    { source: '/facts', destination: '/archive', permanent: true },
    { source: '/facts/:path*', destination: '/archive', permanent: true },

    // A myth correction is a narrative evidence format — the claim, why it is repeated, what
    // the record actually shows — so its home is Stories. It used to land on Methodology, which
    // answers a different question: Methodology is how the archive knows, and a myth correction
    // is whether a historical claim is true. A reader who bookmarked `/myths` wanted the second.
    { source: '/myths', destination: '/stories', permanent: true },
    { source: '/myths/:path*', destination: '/stories', permanent: true },

    { source: '/legal', destination: '/law', permanent: true },
    { source: '/legal/:path*', destination: '/law/:path*', permanent: true },

    // `/map` is the front page. `/explore` has no rule here: its query-preserving 308 move to
    // `/archive#map` lives in the proxy (`archive-routing.ts`), keeping `/explore/api` untouched.
    // So does `/locate`: a rule here would run before the proxy and cost a second hop.
    { source: '/map', destination: '/', permanent: true },

    // `/library` and `/rooms` are old names for the collections hub, now the Archive's lens chips.
    { source: '/library', destination: '/archive', permanent: true },
    { source: '/rooms', destination: '/archive', permanent: true },

    // Retired hub escape hatches. Query strings are preserved by Next when the destination
    // omits its own query, so `/law/browse?q=voting` lands on `/law?q=voting`.
    { source: '/law/browse', destination: '/law', permanent: true },
    { source: '/books/browse', destination: '/books', permanent: true },

    // The inventions index is the Archive's kind filter, not a second catalog.
    { source: '/inventions', destination: '/archive?kind=inventions', permanent: true },

    // Preserve the absorbed Tulsa record's published place URL. Entity-id redirects use
    // published.release_entity_redirects; this slug-specific redirect serves the older place
    // URL.
    {
      source: '/place/tulsa-race-massacre--gap_tulsa_race_massacre',
      destination: '/place/tulsa-race-massacre',
      permanent: true,
    },
  ];
}
