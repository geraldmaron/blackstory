/**
 * `/books`: the Archive's books lens. The challenged titles under the Archive's head, with the
 * state tile map as the lens's exhibit and the states by challenge count one switch away. The
 * list is national; a state is where a cited report places a challenge. Its own canonical
 * address (docs/ui/archive-url-contract.md, 10.3).
 */
import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import { buildStaticPageMetadata } from '../../../lib/seo/metadata-builders';
import { loadBannedBooksListing } from '../../../lib/banned-books/public-source.js';
import { PageFrame } from '../../../components/page';
import { ArchiveHead } from '../../archive/ArchiveHead';
import { Outcome } from '../../records/RecordsIndex';
import {
  bookStateName,
  booksCatalogFacts,
  buildBooksBrowseHref,
  type BooksCatalogFacts,
  buildBooksBrowseViewModel,
  type RawBooksBrowseParams,
} from '../books-view-model';
import { BooksBrowseSections } from '../BooksBrowseSections';
import { BooksStage } from '../BooksStage';
import { isbnsKnownWithoutCovers } from '../books-cover-availability';
import { BOOKS_PAGE_DESCRIPTION } from '../books-copy';
import '../../reading-page.css';
import '../../archive/lens.css';
import '../books.css';

void React;

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/books',
  title: 'Banned books',
  description: BOOKS_PAGE_DESCRIPTION,
});

type BooksPageProps = {
  readonly searchParams: Promise<RawBooksBrowseParams>;
};

const narrowed = (view: ReturnType<typeof buildBooksBrowseViewModel>): boolean =>
  view.totalMatched !== view.totalAvailable;

function dek(view: ReturnType<typeof buildBooksBrowseViewModel>): string {
  const states = view.stateCounts.length;
  const titles =
    view.totalMatched === view.totalAvailable
      ? `${view.totalAvailable.toLocaleString('en-US')} titles`
      : `${view.totalMatched.toLocaleString('en-US')} of ${view.totalAvailable.toLocaleString('en-US')} titles`;
  // Nothing matched: there is no state to count, so the sentence does not name any.
  const where =
    view.state !== 'all'
      ? ` in ${bookStateName(view.state)}`
      : states > 0
        ? ` across ${states} ${states === 1 ? 'state' : 'states'}`
        : '';
  return `${titles} challenged in schools and libraries${where}, cited from public reports.`;
}

export default async function BooksPage({ searchParams }: BooksPageProps) {
  const params = await searchParams;
  const snapshot = await loadBannedBooksListing();
  if (snapshot.books.length === 0) {
    return (
      <PageFrame width="wide" className="ds-books">
        <div className="ds-lens ds-books-stage">
          <div className="ds-lens__main">
            <ArchiveHead title="Banned books" view={null} lens="books" />
            <Outcome
              title="The catalog did not load"
              action={{ href: '/books', label: 'Try again' }}
            >
              The titles and their reports are kept, only this page failed to read them.
            </Outcome>
          </div>
        </div>
      </PageFrame>
    );
  }

  const built = buildBooksBrowseViewModel(snapshot, params);
  // A title known to have no cover upstream gets no ISBN, so it renders typeset without a failing
  // request. Unchecked titles render as usual and are checked in the background.
  const uncovered = isbnsKnownWithoutCovers(
    built.items.map((item) => item.coverIsbn),
    'L',
  );
  const view = {
    ...built,
    items: built.items.map((item) =>
      item.coverIsbn && uncovered.has(item.coverIsbn) ? { ...item, coverIsbn: undefined } : item,
    ),
  };

  return (
    <PageFrame
      width="wide"
      className="ds-books"
      // A challenge names a state, so the page's map is the states, shaded by how many titles.
      stage={
        <BooksStage
          current={view.state}
          states={view.stateCounts.map((entry) => ({
            ...entry,
            href: buildBooksBrowseHref({
              q: view.q,
              state: entry.code,
              author: view.author,
              sort: view.sort,
              dir: view.dir,
              view: 'covers',
            }),
          }))}
        />
      }
      masthead={<BooksCaption view={view} facts={booksCatalogFacts(snapshot)} />}
    >
      <BooksBrowseSections
        view={view}
        // The title and the count are in the map's caption; a narrowed list still says what it holds.
        head={
          <ArchiveHead {...(narrowed(view) ? { dek: dek(view) } : {})} view={null} lens="books" />
        }
      />
    </PageFrame>
  );
}

/** Douglass escaped in 1838; said only while his Narrative is the oldest title on the list. */
const DOUGLASS_NARRATIVE = 'narrative-of-the-life-of-frederick-douglass';

/**
 * The map's caption: what these books are and why they are here. Every figure and both named
 * titles come from the catalog (`booksCatalogFacts`), so research that adds a title changes it.
 */
function BooksCaption({
  view,
  facts,
}: {
  readonly view: ReturnType<typeof buildBooksBrowseViewModel>;
  readonly facts: BooksCatalogFacts;
}) {
  const chosen = view.stateCounts.find((entry) => entry.code === view.state);
  const { oldest, widest, topState } = facts;
  return (
    <div className="ds-books-caption ds-opening">
      <p className="ds-night-eyebrow">Challenged in schools and libraries</p>
      <h1 className="ds-books-caption__title">Banned books</h1>
      <p className="ds-opening__lede">
        <strong>{facts.total.toLocaleString('en-US')}</strong> books so far, and the list is still
        growing as the research goes on. Every one is about Black life, and every one was the
        subject of a complaint to a school or a public library that ended up in a public report.
      </p>
      {oldest || widest ? (
        <p>
          {oldest ? (
            <>
              The oldest is <Link href={`/books/${oldest.slug}`}>{oldest.title}</Link>,{' '}
              {oldest.slug.startsWith(DOUGLASS_NARRATIVE)
                ? `which Douglass published in ${oldest.year}, seven years after he escaped.`
                : `published in ${oldest.year}.`}{' '}
            </>
          ) : null}
          {widest ? (
            <>
              The one challenged in the most places is{' '}
              <Link href={`/books/${widest.slug}`}>{widest.title}</Link> by {widest.authorNames},
              reported in {widest.states} {widest.states === 1 ? 'state' : 'states'}.
            </>
          ) : null}
        </p>
      ) : null}
      {chosen ? (
        <p>
          <strong>{chosen.count.toLocaleString('en-US')}</strong> of the titles were challenged in{' '}
          {chosen.name}. A state showing up here doesn’t mean the book is gone from every school in
          it.{' '}
          <a
            href={buildBooksBrowseHref({
              q: view.q,
              state: 'all',
              author: view.author,
              sort: view.sort,
              dir: view.dir,
              view: view.view,
            })}
          >
            All states
          </a>
        </p>
      ) : topState ? (
        <p>
          {topState.name} accounts for <strong>{topState.count.toLocaleString('en-US')}</strong> of
          the titles, more than any other state. A state showing up here doesn’t mean the book is
          gone from every school in it.
        </p>
      ) : null}
      <p>
        Each book has its own page with the district, the school year and the source for every
        challenge, and a link to buy a copy.
      </p>
    </div>
  );
}
