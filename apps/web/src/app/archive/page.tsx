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
import { permanentRedirect } from 'next/navigation';
import { archiveMapHref } from '../../lib/redirects/archive-routing';
import { ListView, listMetadata, type ArchiveParams } from './list-view';

// Every address is one reader's filter set over live data; nothing here is a static page.
export const dynamic = 'force-dynamic';

type ArchivePageProps = { readonly searchParams: Promise<ArchiveParams> };

/** `view=map`: the proxy answers it first (`archiveLensRedirect`); this is the fallback. */
function mapAsList(params: ArchiveParams): string | null {
  const view = Array.isArray(params.view) ? params.view[0] : params.view;
  return view?.trim().toLowerCase() === 'map' ? archiveMapHref(params) : null;
}

export async function generateMetadata({ searchParams }: ArchivePageProps): Promise<Metadata> {
  const params = await searchParams;
  return mapAsList(params) ? { title: 'Archive' } : listMetadata(params);
}

export default async function ArchivePage({ searchParams }: ArchivePageProps) {
  const params = await searchParams;
  const list = mapAsList(params);
  if (list) permanentRedirect(list);
  return <ListView params={params} />;
}
