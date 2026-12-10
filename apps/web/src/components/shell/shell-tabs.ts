/**
 * The phone's four tabs, Archive, Stories, Data and Memorial. The desktop header reads the same
 * registry sections (`NAV_SECTIONS`, which adds About), and both ask `navSectionFor` which one is
 * current, so they cannot disagree.
 *
 * Built from the destination registry, not written out. The lenses (law, books, presidents,
 * inventions) live inside the Archive; trust pages and forms hang off About and the footer.
 */
import { navSectionFor, primaryNavDestinations } from '../../lib/nav/destination-registry';
import type { DestinationIconId } from '@repo/public-contracts/destinations';

export type ShellTabId = '/archive' | '/stories' | '/data' | '/memorial' | '/about';

export type ShellTab = {
  readonly id: ShellTabId;
  readonly label: string;
  readonly href: string;
  readonly icon: DestinationIconId;
};

export const SHELL_TABS: readonly ShellTab[] = primaryNavDestinations().map((destination) => ({
  id: destination.path as ShellTabId,
  label: destination.label,
  href: destination.path,
  icon: destination.icon,
}));

/** Which section is current (the phone's four tabs, or About). No tab on the front page. */
export function currentTabFor(pathname: string): ShellTabId | null {
  return (navSectionFor(pathname)?.href as ShellTabId | undefined) ?? null;
}
