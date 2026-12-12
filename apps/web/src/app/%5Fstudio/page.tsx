/**
 * Standalone, zero-legacy-CSS design exploration route served at `/_studio`.
 * Directory uses Next.js App Router escaped underscore `%5Fstudio` so `/_studio` routes cleanly.
 */
import type { Metadata } from 'next';
import { loadStudioPayload } from '../../components/studio/studio-data';
import { StudioWorkbench, type StudioConceptId } from '../../components/studio/StudioWorkbench';
import { buildStaticPageMetadata } from '../../lib/seo/metadata-builders';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/_studio',
  title: 'BlackStory Studio · First African Baptist Church',
  description:
    'Clean-sheet architectural exploration for First African Baptist Church, Savannah, Georgia.',
  noIndex: true,
});

function parseConcept(raw: string | string[] | undefined): StudioConceptId {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === '1' || val === '2' || val === '3' || val === '4') return val;
  return '4';
}

export default async function StudioPage({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [data, params] = await Promise.all([loadStudioPayload(), searchParams]);
  return <StudioWorkbench data={data} initialConcept={parseConcept(params.concept)} />;
}
