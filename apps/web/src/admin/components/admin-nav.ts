/**
 * Single source of truth for admin information architecture.
 *
 * Surfaces are organized into 6 workspaces (Today + 5 groups): Editorial, Archive, Triage,
 * Assets & Taxonomy, and Operations. The sidebar, mobile drawer, breadcrumbs, and ⌘K command
 * palette all read from this manifest. Legacy intake/quick-action paths stay reachable via
 * ⌘K, the global + Create menu, and direct URLs.
 */

import type { CommandPaletteItem } from '@repo/ui';

/** Queue sizes a destination can badge; the values come from `/admin/api/queue-counts`. */
export type AdminQueueKey = 'submissions' | 'inbox' | 'storyReview';

export type AdminNavIconKey =
  | 'today'
  | 'stories'
  | 'storyReview'
  | 'authors'
  | 'entities'
  | 'sources'
  | 'citationHealth'
  | 'footprint'
  | 'queue'
  | 'submissions'
  | 'graylist'
  | 'discovery'
  | 'media'
  | 'tags'
  | 'releases'
  | 'audit'
  | 'switches';

export type AdminNavDestination = {
  readonly href: string;
  readonly label: string;
  readonly icon: AdminNavIconKey;
  /** Extra palette match terms for names operators use that are not in the label. */
  readonly keywords?: readonly string[];
  /** When set, the sidebar shows this queue's size beside the label. */
  readonly queue?: AdminQueueKey;
  /** Secondary route prefixes that belong to this destination for active-state highlighting. */
  readonly childPrefixes?: readonly string[];
};

export type AdminNavGroup = {
  readonly id: string;
  readonly label: string;
  readonly destinations: readonly [AdminNavDestination, ...AdminNavDestination[]];
};

export type AdminPaletteSecondaryRoute = {
  readonly href: string;
  readonly label: string;
  readonly group: string;
  readonly keywords?: readonly string[];
};

export const ADMIN_HOME: AdminNavDestination = {
  href: '/admin',
  label: 'Today',
  icon: 'today',
  keywords: ['work', 'ops', 'operations', 'home', 'dashboard', 'overview', 'pick up'],
};

/** Destinations shown above the groups, in order. */
export const ADMIN_TOP_LEVEL: readonly AdminNavDestination[] = [ADMIN_HOME];

export const ADMIN_NAV_GROUPS: readonly AdminNavGroup[] = [
  {
    id: 'editorial',
    label: 'Editorial',
    destinations: [
      {
        href: '/admin/stories',
        label: 'Stories & articles',
        icon: 'stories',
        keywords: ['writing', 'editor', 'drafts', 'articles', 'chapters', 'layouts'],
      },
      {
        href: '/admin/stories/review',
        label: 'Story packets',
        icon: 'storyReview',
        queue: 'storyReview',
        keywords: ['story review', 'packets'],
      },
      {
        href: '/admin/stories/contributors',
        label: 'Authors & bylines',
        icon: 'authors',
        keywords: ['people', 'contributors', 'author', 'profile', 'byline', 'neo', 'gerald'],
      },
    ],
  },
  {
    id: 'archive',
    label: 'Archive',
    destinations: [
      {
        href: '/admin/catalog',
        label: 'Entities',
        icon: 'entities',
        keywords: ['catalog', 'records', 'people', 'places', 'merge'],
      },
      {
        href: '/admin/sources',
        label: 'Sources',
        icon: 'sources',
        keywords: ['feeds', 'publishers', 'organizations', 'source library'],
      },
      {
        href: '/admin/citation-health',
        label: 'Citation health',
        icon: 'citationHealth',
        keywords: ['links', 'rot', 'broken'],
      },
      {
        href: '/admin/footprint',
        label: 'Footprint',
        icon: 'footprint',
        keywords: ['map', 'coverage', 'states', 'gaps', 'geography'],
      },
    ],
  },
  {
    id: 'triage',
    label: 'Triage',
    destinations: [
      {
        href: '/admin/queue',
        label: 'Unified queue',
        icon: 'queue',
        queue: 'inbox',
        keywords: [
          'open work',
          'todo',
          'pending',
          'oldest',
          'triage',
          'inbox',
          'cases',
          'requests',
        ],
        childPrefixes: ['/admin/inbox', '/admin/cases', '/admin/work'],
      },
      {
        href: '/admin/submissions',
        label: 'Submissions',
        icon: 'submissions',
        queue: 'submissions',
        keywords: ['intake', 'quarantine', 'leads', 'corrections', 'appeals', 'abuse'],
      },
      {
        href: '/admin/graylist',
        label: 'Graylist',
        icon: 'graylist',
        keywords: ['blocked', 'held', 'suppressed'],
      },
      {
        href: '/admin/discovery',
        label: 'Discovery runs',
        icon: 'discovery',
        keywords: ['crawl', 'harvest'],
      },
    ],
  },
  {
    id: 'assets',
    label: 'Assets & taxonomy',
    destinations: [
      {
        href: '/admin/media',
        label: 'Media library',
        icon: 'media',
        keywords: ['images', 'photos', 'audio', 'assets', 'rights', 'uploads', 'dam'],
      },
      {
        href: '/admin/tags',
        label: 'Tags & topics',
        icon: 'tags',
        keywords: ['taxonomy', 'topics', 'labels', 'categories', 'aliases'],
      },
    ],
  },
  {
    id: 'operations',
    label: 'Operations',
    destinations: [
      {
        href: '/admin/releases',
        label: 'Releases',
        icon: 'releases',
        keywords: ['ship', 'publish', 'manifests', 'rollback'],
      },
      {
        href: '/admin/audit',
        label: 'Audit log',
        icon: 'audit',
        keywords: ['history', 'who did', 'events'],
      },
      {
        href: '/admin/switches',
        label: 'Switches',
        icon: 'switches',
        keywords: ['flags', 'toggles', 'kill switch'],
      },
    ],
  },
];

/** Deep-linked sub-desks and actions kept off the primary sidebar but always one ⌘K away. */
export const ADMIN_SECONDARY_PALETTE_ROUTES: readonly AdminPaletteSecondaryRoute[] = [
  {
    href: '/admin/stories/new',
    label: 'New story / article',
    group: 'Quick actions',
    keywords: ['create', 'write', 'draft', 'compose'],
  },
  {
    href: '/admin/quick-add',
    label: 'Quick add URL lead',
    group: 'Quick actions',
    keywords: ['create', 'new entity', 'lead', 'intake'],
  },
  {
    href: '/admin/evidence',
    label: 'Attach evidence to case',
    group: 'Quick actions',
    keywords: ['citation', 'proof', 'evidence'],
  },
  {
    href: '/admin/inbox',
    label: 'Research inbox (pending cases)',
    group: 'Triage',
    keywords: ['triage', 'pending', 'incoming', 'cases'],
  },
  {
    href: '/admin/cases',
    label: 'All research cases',
    group: 'Triage',
    keywords: ['research cases', 'promote', 'all'],
  },
  {
    href: '/admin/work',
    label: 'Management requests',
    group: 'Triage',
    keywords: ['work', 'requests', 'approve'],
  },
  {
    href: '/admin/catalog/merge',
    label: 'Merge duplicate entities',
    group: 'Archive',
    keywords: ['dedupe', 'absorb', 'merge'],
  },
];

function matchesPrefix(pathname: string, prefix: string): boolean {
  if (prefix === '/admin') return pathname === prefix;
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * The one destination a path belongs to: the longest matching href or childPrefix, so
 * `/admin/stories/contributors` lights Authors & bylines and `/admin/inbox` lights Unified queue.
 */
export function activeDestination(pathname: string): string | null {
  let bestHref: string | null = null;
  let bestLength = -1;
  for (const destination of [
    ...ADMIN_TOP_LEVEL,
    ...ADMIN_NAV_GROUPS.flatMap((group) => group.destinations),
  ]) {
    const prefixes = [destination.href, ...(destination.childPrefixes ?? [])];
    for (const prefix of prefixes) {
      if (matchesPrefix(pathname, prefix) && prefix.length > bestLength) {
        bestHref = destination.href;
        bestLength = prefix.length;
      }
    }
  }
  return bestHref;
}

/**
 * Every primary destination, secondary sub-desk, quick action, and caller extra as palette items.
 */
export function adminPaletteItems(
  extras: readonly { readonly href: string; readonly label: string; readonly group: string }[] = [],
): readonly CommandPaletteItem[] {
  return [
    ...ADMIN_TOP_LEVEL.map((destination) => ({
      id: destination.href,
      label: destination.label,
      hint: destination.href,
      ...keywordsOf(destination),
    })),
    ...ADMIN_NAV_GROUPS.flatMap((group) =>
      group.destinations.map((destination) => ({
        id: destination.href,
        label: destination.label,
        group: group.label,
        hint: destination.href,
        ...keywordsOf(destination),
      })),
    ),
    ...ADMIN_SECONDARY_PALETTE_ROUTES.map((route) => ({
      id: route.href,
      label: route.label,
      group: route.group,
      hint: route.href,
      ...(route.keywords ? { keywords: route.keywords } : {}),
    })),
    ...extras.map((extra) => ({ id: extra.href, label: extra.label, group: extra.group })),
  ];
}

function keywordsOf(destination: AdminNavDestination): { keywords?: readonly string[] } {
  return destination.keywords ? { keywords: destination.keywords } : {};
}
