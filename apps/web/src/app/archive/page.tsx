/**
 * `/archive`: one page, one filter model, two views (docs/ui/archive-url-contract.md section
 * 10). The list is the default view and the timeline is the same rows along time; the map is
 * the night stage behind both. A lens that has
 * its own catalog (`/law`, `/books`) renders through `ArchiveHead` on its own address.
 *
 * No `loading.tsx`: a segment loading file streams the page into a block only script reveals, so
 * the list would not read without JavaScript.
 */
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { recordsQueryFromExplore } from '../../lib/discovery/explore-collection';
import { parseExploreSearchParams } from '../../lib/map-experience/url-state';
import { recordsHref } from '../../lib/records/records-query';
import { ListView, listMetadata, type ArchiveParams } from './list-view';

// Every address is one reader's filter set over live data; nothing here is a static page.
export const dynamic = 'force-dynamic';

type ArchivePageProps = { readonly searchParams: Promise<ArchiveParams> };

/**
 * `view=map` is the Archive with its map open to the whole window: the same narrowing as the
 * list, with `#map`, which the map's controls read (`NightHold`). A fragment, because the proxy
 * strips any query parameter the list does not own.
 */
function mapAsList(params: ArchiveParams): string | null {
  const view = Array.isArray(params.view) ? params.view[0] : params.view;
  if (view?.trim().toLowerCase() !== 'map') return null;
  const list = recordsHref(recordsQueryFromExplore(parseExploreSearchParams(params)));
  return `${list}#map`;
}

export async function generateMetadata({ searchParams }: ArchivePageProps): Promise<Metadata> {
  const params = await searchParams;
  return mapAsList(params) ? { title: 'Archive' } : listMetadata(params);
}

export default async function ArchivePage({ searchParams }: ArchivePageProps) {
  const params = await searchParams;
  const list = mapAsList(params);
  if (list) redirect(list);
  return <ListView params={params} />;
}
