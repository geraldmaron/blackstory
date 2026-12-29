/**
 * `/books`: ground-up Visual Book Cover Gallery & State Challenge Filter on Archive Paper.
 */
import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBook, faMapLocationDot, faXmark } from '@fortawesome/free-solid-svg-icons';
import { buildStaticPageMetadata } from '../../../lib/seo/metadata-builders';
import { loadBannedBooksListing } from '../../../lib/banned-books/public-source.js';
import {
  bookStateName,
  BOOKS_SORT_PRESETS,
  booksCatalogFacts,
  buildBooksBrowseHref,
  buildBooksBrowseViewModel,
  type RawBooksBrowseParams,
} from '../books-view-model';
import { openLibraryCoverUrl } from '../books-cover';
import { BookCoverImg } from '../BookCoverImg';
import { isbnsKnownWithoutCovers } from '../books-cover-availability';
import { BOOKS_COVER_CREDIT, BOOKS_INDEX_NOTE, BOOKS_PAGE_DESCRIPTION } from '../books-copy';

void React;

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/books',
  title: 'Banned books',
  description: BOOKS_PAGE_DESCRIPTION,
});

type BooksPageProps = {
  readonly searchParams: Promise<RawBooksBrowseParams>;
};

export default async function BooksPage({ searchParams }: BooksPageProps) {
  const params = await searchParams;
  const snapshot = await loadBannedBooksListing();

  if (snapshot.books.length === 0) {
    return (
      <main id="main" className="bs-surface bs-surface--obsidian">
        <header className="bs-opener">
          <div className="bs-opener__inner">
            <p className="bs-kicker">
              <FontAwesomeIcon icon={faBook} className="bs-ico bs-ico--copper" aria-hidden="true" />
              <span>Catalog · Challenged in Schools & Libraries</span>
            </p>
            <h1 className="bs-opener__title">Banned books</h1>
            <p className="bs-opener__lede">
              The catalog did not load right now. Reload the page to try again.
            </p>
          </div>
        </header>
      </main>
    );
  }

  const built = buildBooksBrowseViewModel(snapshot, params);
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
  const facts = booksCatalogFacts(snapshot);

  return (
    <main id="main" className="bs-surface bs-surface--obsidian">
      <header className="bs-opener">
        <div className="bs-opener__inner">
          <p className="bs-kicker">
            <FontAwesomeIcon icon={faBook} className="bs-ico bs-ico--copper" aria-hidden="true" />
            <span>Catalog · Challenged in Schools & Libraries</span>
          </p>
          <h1 className="bs-opener__title">Banned books</h1>
          <p className="bs-opener__lede">
            Every title here is about Black life and was challenged in a school or public library
            where cited in public reports. Each book carries its district, school year, and source.
          </p>
          <div className="bs-opener__meta">
            <span>{view.totalAvailable.toLocaleString('en-US')} documented titles</span>
            <span>{view.stateCounts.length} states with cited challenges</span>
            {facts.topState ? (
              <span>
                Most challenged titles: {facts.topState.name} ({facts.topState.count})
              </span>
            ) : null}
          </div>
        </div>
      </header>
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio">
        <div className="bs-folio__layout bs-folio__layout--wide">
          <div>
            {/* State Challenge Filter Bar */}
            <section className="bs-section" aria-label="Filter by state and order">
              <div className="bs-section__head">
                <h2 className="bs-section__title">
                  {view.state !== 'all'
                    ? `Challenged in ${bookStateName(view.state)}`
                    : 'Visual book gallery'}
                </h2>
                <span className="bs-section__meta">
                  {view.totalMatched.toLocaleString('en-US')} of{' '}
                  {view.totalAvailable.toLocaleString('en-US')} titles
                </span>
              </div>

              <form
                action="/books"
                method="get"
                role="search"
                aria-label="Search challenged books"
                style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}
              >
                {view.state !== 'all' ? (
                  <input type="hidden" name="state" value={view.state} />
                ) : null}
                {view.sort !== 'title' ? (
                  <input type="hidden" name="sort" value={view.sort} />
                ) : null}
                {view.dir !== 'asc' ? <input type="hidden" name="dir" value={view.dir} /> : null}
                <label htmlFor="books-search-q" className="ds-visually-hidden">
                  Search challenged books by title, author, or state
                </label>
                <input
                  id="books-search-q"
                  name="q"
                  type="search"
                  defaultValue={view.q}
                  placeholder="Search title, author, or state"
                  style={{
                    flex: '1 1 220px',
                    minHeight: 40,
                    padding: '8px 12px',
                    border: '1px solid var(--bs-folio-rule-strong)',
                    background: 'var(--bs-folio-surface)',
                    color: 'var(--bs-folio-text)',
                    fontFamily: 'inherit',
                    fontSize: 'var(--ds-text-body-sm)',
                  }}
                />
                <button type="submit" className="bs-btn bs-btn--sm bs-btn--primary">
                  Search
                </button>
              </form>

              <div className="bs-books-filter-rail">
                <Link
                  href={buildBooksBrowseHref({ ...view, state: 'all' })}
                  prefetch={false}
                  className={`bs-btn bs-btn--sm ${view.state === 'all' ? 'bs-btn--primary' : 'bs-btn--light'}`}
                >
                  All states
                </Link>
                {view.stateCounts.map((entry) => {
                  const active = view.state === entry.code;
                  return (
                    <Link
                      key={entry.code}
                      href={buildBooksBrowseHref({ ...view, state: entry.code })}
                      prefetch={false}
                      className={`bs-btn bs-btn--sm ${active ? 'bs-btn--primary' : 'bs-btn--light'}`}
                    >
                      <FontAwesomeIcon
                        icon={faMapLocationDot}
                        className="bs-ico"
                        aria-hidden="true"
                      />
                      <span>
                        {entry.name} ({entry.count})
                      </span>
                    </Link>
                  );
                })}
                {view.state !== 'all' || Boolean(view.q) || view.author !== 'all' ? (
                  <Link href="/books" prefetch={false} className="bs-btn bs-btn--sm bs-btn--light">
                    <FontAwesomeIcon icon={faXmark} className="bs-ico" aria-hidden="true" />
                    <span>Clear filters</span>
                  </Link>
                ) : null}
              </div>

              <div className="bs-books-sort-rail">
                {BOOKS_SORT_PRESETS.map((preset) => {
                  const active = view.sort === preset.sort && view.dir === preset.dir;
                  return (
                    <Link
                      key={`${preset.sort}-${preset.dir}`}
                      href={buildBooksBrowseHref({
                        ...view,
                        sort: preset.sort,
                        dir: preset.dir,
                      })}
                      prefetch={false}
                      className={`bs-btn bs-btn--sm ${active ? 'bs-btn--primary' : 'bs-btn--light'}`}
                    >
                      {preset.label}
                    </Link>
                  );
                })}
              </div>

              {/* Visual 2:3 Cover Gallery */}
              <div className="bs-books-grid">
                {view.items.map((book) => (
                  <Link
                    key={book.id}
                    href={`/books/${book.slug}`}
                    prefetch={false}
                    className="bs-book-card"
                  >
                    <div className="bs-book-card__cover">
                      <BookCoverImg
                        src={book.coverIsbn ? openLibraryCoverUrl(book.coverIsbn, 'L') : undefined}
                        title={book.title}
                        authorNames={book.authorNames}
                        publishedDate={book.publishedDate}
                      />
                    </div>
                    <h3 className="bs-book-card__title">{book.title}</h3>
                    <p className="bs-book-card__author">{book.authorNames}</p>
                    <p className="bs-book-card__meta">
                      {book.states.length} {book.states.length === 1 ? 'state' : 'states'} ·{' '}
                      {book.citationCount} {book.citationCount === 1 ? 'source' : 'sources'}
                    </p>
                  </Link>
                ))}
              </div>
              <p
                style={{
                  marginTop: 24,
                  fontSize: 'var(--ds-text-caption)',
                  color: 'var(--bs-folio-muted)',
                  lineHeight: 1.55,
                }}
              >
                {BOOKS_INDEX_NOTE} {BOOKS_COVER_CREDIT}
              </p>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
