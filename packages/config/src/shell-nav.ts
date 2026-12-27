/**
 * Shell-bar navigation, derived from the semantic destination catalog.
 *
 * This file is an ADAPTER, not a registry. The product's destinations, their canonical paths and
 * their families live once in `@repo/public-contracts/destinations`; everything here is the
 * shell bar's own composition of that table: the four product pillars, the overflow disclosure,
 * and the footer columns.
 *
 * WHY IT IS DERIVED AND NOT A LIST. A hand-kept list cannot notice that a route it names has
 * stopped existing: one went on emitting `/chapters` and `/library` for months after both became
 * permanent redirects, pointing the top nav on every page of the site into a 308. A derived list
 * cannot name a route that does not exist.
 *
 * Admin reads `PRIMARY_NAV` for its cross-app chrome; the public web app derives its own nav from
 * the same catalog through `apps/web/src/lib/nav/destination-registry.ts`, which adds the web-only
 * presentation (crawl facts, card copy, surface class) the catalog deliberately refuses to hold.
 */

import {
  allSemanticDestinations,
  primaryAxes,
  semanticDestinationById,
  semanticDestinationsInFamily,
  type DestinationFamily,
  type SemanticDestination,
} from '@repo/public-contracts/destinations';

export type ShellNavItem = {
  readonly href: string;
  readonly label: string;
};

const toItem = (destination: SemanticDestination): ShellNavItem => ({
  href: destination.path,
  label: destination.label,
});

const byId = (id: string): ShellNavItem => {
  const destination = semanticDestinationById(id);
  if (!destination) throw new Error(`shell-nav: missing destination "${id}"`);
  return toItem(destination);
};

/**
 * Always-visible top-level nav: the four product pillars, in product order
 * (Explore, Law, Data, Read).
 *
 * Home is deliberately absent: the brand lockup already links home on every surface.
 * About belongs in the footer and mobile menu, not the top bar.
 */
export const PRIMARY_NAV: readonly ShellNavItem[] = primaryAxes().map(toItem);

const family = (name: DestinationFamily): readonly ShellNavItem[] =>
  semanticDestinationsInFamily(name)
    .filter((destination) => destination.browsable)
    .map(toItem);

/**
 * Overflow routes: companion catalogs, quiet standalone Memorial, trust pages, and take part.
 */
export const OVERFLOW_NAV: readonly ShellNavItem[] = [
  ...family('reference'),
  ...family('data'),
  ...family('memorial'),
  ...family('trust'),
  ...family('participate'),
];

export type FooterNavColumn = {
  readonly title: string;
  readonly items: readonly ShellNavItem[];
};

/**
 * Footer columns for the admin shell, aligned with the public web footer's four-pillar hierarchy.
 *
 * The public web footer derives its own columns from `destination-registry.ts`. Both derive from
 * the same catalog, and `shell-nav.test.ts` fails if either can name a destination the catalog
 * does not hold.
 */
export const FOOTER_NAV_COLUMNS: readonly FooterNavColumn[] = [
  { title: 'Explore & Reference', items: [byId('archive'), byId('law'), ...family('reference')] },
  {
    title: 'Data & Read',
    items: [byId('data'), ...family('data'), byId('stories'), ...family('memorial')],
  },
  { title: 'About', items: family('trust') },
  { title: 'Take part', items: family('participate') },
];

/** Every public destination as a flat list, for consumers that want the whole surface. */
export const ALL_SHELL_DESTINATIONS: readonly ShellNavItem[] = allSemanticDestinations()
  .filter((destination) => destination.isPublic)
  .map(toItem);

export function isShellNavActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  try {
    if (/^https?:\/\//i.test(href)) {
      const url = new URL(href);
      return isShellNavActive(pathname, url.pathname);
    }
  } catch {
    // fall through
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
