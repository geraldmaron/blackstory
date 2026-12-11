/**
 * sitemap helpers derive URL entries from active release projections.
 * Consumed by `app/sitemap.xml/route.ts`; keeps release-scoped routing logic testable.
 */
import type { MetadataRoute } from 'next';
import { ARCHIVE_REDIRECTS_ENABLED } from '../redirects/archive-redirects.mjs';
import { crawlableDestinations } from '../nav/destination-registry';
import { canStandHere } from '../place/public-place-path';
import { publicRecordHref, placeSlugCollisionCounts } from '../place/place-slug';

export type SitemapEntityEntry = {
  readonly id: string;
  readonly displayName?: string;
  readonly kind?: string;
  readonly summary?: string;
  readonly locationPrecision?: string;
  readonly updatedAt?: string;
};

/** A published story. `path` is its canonical address when it lives under a collection's own
 * route (`/presidents/{slug}`); without one it is addressed at `/stories/{slug}`. */
export type SitemapStoryEntry = {
  readonly slug: string;
  readonly path?: string;
  readonly publishedAt?: string;
  readonly updatedAt?: string;
};

export type BuildSitemapOptions = {
  readonly siteUrl?: string;
  readonly releaseGeneratedAt?: string;
  readonly entities?: readonly SitemapEntityEntry[];
  readonly stories?: readonly SitemapStoryEntry[];
  /** Paths of the figure pages that have something to draw in this release (`/data/D-01`). */
  readonly figures?: readonly string[];
  /** Additional canonical paths (such as `/books/{slug}` and `/law/{slug}`). */
  readonly extraPaths?: readonly string[];
};

const ARCHIVE_PATHS_BEFORE: Readonly<Record<string, string>> = {
  '/archive': '/records',
  '/archive?view=map': '/explore',
};

/**
 * The static routes, derived from the destination registry rather than restated here (SP-19).
 *
 * The list this replaced was hand-kept, and it drifted exactly the way a hand-kept list does: it
 * carried `/history` TWICE — a duplicate `<url>` in the emitted XML — and went on carrying it
 * after `/history` became a redirect, so the sitemap taught crawlers a URL that immediately
 * disowns itself. Now a route is in the sitemap if and only if its registry entry has `crawl`.
 */
function staticRoutes(): readonly {
  readonly path: string;
  readonly changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  readonly priority: number;
}[] {
  return crawlableDestinations().map((destination) => ({
    // With the phase 4b redirects switched off, the Archive's 4a addresses are the canonical
    // ones again, so they are the ones listed.
    path: ARCHIVE_REDIRECTS_ENABLED
      ? destination.path
      : (ARCHIVE_PATHS_BEFORE[destination.path] ?? destination.path),
    changeFrequency: destination.crawl?.changeFrequency,
    priority: destination.crawl?.priority ?? 0.5,
  }));
}

function resolveSiteUrl(siteUrl: string | undefined): string {
  return siteUrl ?? process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3048';
}

function toAbsolute(siteUrl: string, path: string): string {
  return new URL(path, siteUrl).toString();
}

function recordPath(entity: SitemapEntityEntry, collisions: ReadonlyMap<string, number>): string {
  const displayName = entity.displayName?.trim() ?? '';
  if (
    displayName.length > 0 &&
    canStandHere({
      displayName,
      kind: entity.kind ?? 'place',
      summary: entity.summary ?? displayName,
      ...(entity.locationPrecision !== undefined
        ? { locationPrecision: entity.locationPrecision }
        : {}),
    })
  ) {
    return publicRecordHref(
      { id: entity.id, displayName, ...(entity.kind !== undefined ? { kind: entity.kind } : {}) },
      collisions,
    );
  }
  return `/entity/${entity.id}`;
}

/**
 * Builds sitemap entries for static routes, published stories, and record pages from the active
 * release catalog. Stories are the archive's long-form reading pages; without them here a crawler
 * only reaches a story by walking in from `/stories`, and the collection pages are paginated.
 * Standable records emit their family address — `/place/{slug}`, or `/invention/{slug}` for an
 * invention; the rest keep `/entity/{id}`. The sitemap never advertises a URL that redirects, so
 * an invention must be listed in its own family, not at the place address that now 308s away.
 */
export function buildPublicSitemapEntries(
  options: BuildSitemapOptions = {},
): MetadataRoute.Sitemap {
  const siteUrl = resolveSiteUrl(options.siteUrl);
  const releaseStamp = options.releaseGeneratedAt ?? new Date().toISOString();
  const staticEntries: MetadataRoute.Sitemap = staticRoutes().map((route) => ({
    url: toAbsolute(siteUrl, route.path),
    lastModified: releaseStamp,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const entities = options.entities ?? [];
  const collisions = placeSlugCollisionCounts(
    entities.flatMap((entity) =>
      entity.displayName?.trim() ? [{ displayName: entity.displayName }] : [],
    ),
  );

  const entityEntries: MetadataRoute.Sitemap = entities.map((entity) => ({
    url: toAbsolute(siteUrl, recordPath(entity, collisions)),
    lastModified: entity.updatedAt ?? releaseStamp,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  // A story slug can collide with a static route under `/stories` (`/stories/mosaic-credits`);
  // the static entry already lists that URL, and the sitemap never lists one URL twice.
  const seenStories = new Set<string>(staticEntries.map((entry) => entry.url));
  const storyEntries: MetadataRoute.Sitemap = [];
  for (const story of options.stories ?? []) {
    const slug = story.slug.trim();
    if (slug.length === 0) continue;
    const url = toAbsolute(siteUrl, story.path ?? `/stories/${encodeURIComponent(slug)}`);
    if (seenStories.has(url)) continue;
    seenStories.add(url);
    storyEntries.push({
      url,
      lastModified: story.updatedAt ?? story.publishedAt ?? releaseStamp,
      changeFrequency: 'monthly',
      priority: 0.7,
    });
  }

  // A figure's page is revised when its series is rebuilt, which a release does.
  const figureEntries: MetadataRoute.Sitemap = (options.figures ?? []).map((path) => ({
    url: toAbsolute(siteUrl, path),
    lastModified: releaseStamp,
    changeFrequency: 'monthly',
    priority: 0.6,
  }));

  const seenExtra = new Set<string>([
    ...staticEntries.map((entry) => entry.url),
    ...figureEntries.map((entry) => entry.url),
    ...storyEntries.map((entry) => entry.url),
  ]);
  const extraEntries: MetadataRoute.Sitemap = [];
  for (const path of options.extraPaths ?? []) {
    const trimmed = path.trim();
    if (trimmed.length === 0) continue;
    const url = toAbsolute(siteUrl, trimmed);
    if (seenExtra.has(url)) continue;
    seenExtra.add(url);
    extraEntries.push({
      url,
      lastModified: releaseStamp,
      changeFrequency: 'monthly',
      priority: 0.6,
    });
  }

  return [...staticEntries, ...figureEntries, ...extraEntries, ...storyEntries, ...entityEntries];
}

/**
 * What the CDN is told for `/sitemap.xml`. Same shape as `/atlas/catalog`: a force-dynamic
 * route handler keeps this header (dynamic *pages* get `no-store`). Crawlers hit this URL
 * constantly; one origin build per hour is enough for a release-scoped URL list.
 */
export const SITEMAP_CACHE_CONTROL =
  'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function lastmodIso(value: MetadataRoute.Sitemap[number]['lastModified']): string | undefined {
  if (value === undefined) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

/** Serialize the App Router sitemap array to protocol XML. */
export function serializeSitemapXml(entries: MetadataRoute.Sitemap): string {
  const urls = entries
    .map((entry) => {
      const lastmod = lastmodIso(entry.lastModified);
      const changefreq = entry.changeFrequency;
      const priority = entry.priority;
      return [
        '<url>',
        `<loc>${escapeXml(entry.url)}</loc>`,
        lastmod ? `<lastmod>${lastmod}</lastmod>` : '',
        changefreq ? `<changefreq>${changefreq}</changefreq>` : '',
        priority !== undefined ? `<priority>${priority}</priority>` : '',
        '</url>',
      ]
        .filter((part) => part.length > 0)
        .join('');
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
}
