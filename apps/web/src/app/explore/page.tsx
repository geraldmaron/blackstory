/**
 * `/explore` is the old map view's 4a address. While the phase 4b redirects are on, the proxy
 * answers it with a 307 to `/archive?view=map` before this file runs. The map is the night stage
 * behind the Archive now, so either way the address opens the same narrowing as the list.
 * `/explore/api` is unchanged.
 */
import { redirect } from 'next/navigation';
import { recordsQueryFromExplore } from '../../lib/discovery/explore-collection';
import { parseExploreSearchParams } from '../../lib/map-experience/url-state';
import { recordsHref } from '../../lib/records/records-query';
import type { ArchiveParams } from '../archive/list-view';

export const dynamic = 'force-dynamic';

export default async function ExplorePage({
  searchParams,
}: {
  readonly searchParams: Promise<ArchiveParams>;
}) {
  redirect(recordsHref(recordsQueryFromExplore(parseExploreSearchParams(await searchParams))));
}
