/**
 * `/records` is retired into `/archive`. The proxy answers `/records` (with query state intact)
 * with a permanent 308 before this file runs; this fallback guarantees direct hits stay permanent.
 */
import { permanentRedirect } from 'next/navigation';
import { parseRecordsQuery, recordsHref } from '../../lib/records/records-query';
import type { ArchiveParams } from '../archive/list-view';

export const dynamic = 'force-dynamic';

type RecordsPageProps = { readonly searchParams: Promise<ArchiveParams> };

export default async function RecordsPage({ searchParams }: RecordsPageProps) {
  permanentRedirect(recordsHref(parseRecordsQuery(await searchParams)));
}
