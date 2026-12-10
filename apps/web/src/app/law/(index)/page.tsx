/**
 * `/law`: the Archive's law lens. The statutes, amendments and court decisions as a chronology,
 * under the Archive's head, with the time rail as the lens's exhibit. Its own canonical address
 * (docs/ui/archive-url-contract.md, 10.3).
 */
import type { Metadata } from 'next';
import React from 'react';
import { buildStaticPageMetadata } from '../../../lib/seo/metadata-builders';
import { loadLegalCatalog } from '../../../lib/legal/public-source';
import { loadLawRecords } from '../../../lib/legal/public-law-records';
import { PageFrame } from '../../../components/page';
import { ArchiveHead } from '../../archive/ArchiveHead';
import { buildLawBrowseViewModel, lawBrowseHref, type RawLawBrowseParams } from '../law-view-model';
import { LawBrowseSections } from '../LawBrowseSections';
import { lawRecordItems } from '../law-records';
import { LawOpening } from '../LawOpening';
import { lawOpeningFacts } from '../law-opening';
import '../../reading-page.css';
import '../../archive/lens.css';
import '../law.css';

void React;

type LawPageProps = {
  readonly searchParams: Promise<RawLawBrowseParams>;
};

/** The snapshots plus every published law and case record they do not already cover. */
async function loadLawBrowse(searchParams: Promise<RawLawBrowseParams>) {
  const source = await loadLegalCatalog();
  const records = lawRecordItems(await loadLawRecords(), source.snapshots);
  return { source, view: buildLawBrowseViewModel(await searchParams, source, records) };
}

export async function generateMetadata({ searchParams }: LawPageProps): Promise<Metadata> {
  const { view } = await loadLawBrowse(searchParams);
  return {
    ...buildStaticPageMetadata({
      path: lawBrowseHref(view),
      title: 'Law',
      description:
        'Plain-language statutes, regulations, and court decisions that shaped what could be built, owned, attended and voted for.',
    }),
    ...(view.q.trim() || view.sort !== 'chronological'
      ? { robots: { index: false, follow: true } }
      : {}),
  };
}

/** "N laws": the one count on the page, and the span the chronology covers. */
function tally(view: ReturnType<typeof buildLawBrowseViewModel>) {
  if (view.totalAvailable === 0) return undefined;
  const total = view.totalAvailable;
  const of = view.isFiltered ? `${view.totalMatched.toLocaleString('en-US')} of ` : '';
  return (
    <p className="ds-night-tally">
      <strong>{`${of}${total.toLocaleString('en-US')}`}</strong> {total === 1 ? 'law' : 'laws'}
    </p>
  );
}

export default async function LawPage({ searchParams }: LawPageProps) {
  const { source, view } = await loadLawBrowse(searchParams);

  return (
    <PageFrame width="wide" className="ds-law">
      <LawBrowseSections
        view={view}
        catalog={source.snapshots}
        head={
          <ArchiveHead
            title="Law"
            tally={tally(view)}
            opening={
              view.isFiltered ? undefined : <LawOpening facts={lawOpeningFacts(view.items)} />
            }
            view={null}
            lens="law"
          />
        }
      />
    </PageFrame>
  );
}
