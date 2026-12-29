/**
 * `/law`: ground-up Interactive Vertical Chronology of statutes, amendments, and court rulings.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faScroll, faXmark } from '@fortawesome/free-solid-svg-icons';
import { buildStaticPageMetadata } from '../../../lib/seo/metadata-builders';
import { loadLegalCatalog } from '../../../lib/legal/public-source';
import { loadLawRecords } from '../../../lib/legal/public-law-records';
import {
  buildLawBrowseViewModel,
  LAW_ERAS,
  lawBrowseHref,
  type RawLawBrowseParams,
} from '../law-view-model';
import { lawRecordItems } from '../law-records';

void React;

type LawPageProps = {
  readonly searchParams: Promise<RawLawBrowseParams>;
};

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

function formatFacetLabel(value: string): string {
  return value
    .split('-')
    .map((part) => (part.length > 0 ? part[0]!.toUpperCase() + part.slice(1) : part))
    .join(' ');
}

function ChronologyItems({
  items,
}: {
  readonly items: readonly ReturnType<typeof buildLawBrowseViewModel>['items'][number][];
}) {
  return (
    <div className="bs-chronology">
      {items.map((item) => (
        <article key={item.id} className="bs-chronology__item">
          <span className="bs-chronology__year">
            {item.effectiveYear ?? 'Undated'}
            {item.citation ? ` · ${item.citation}` : ''}
          </span>
          <h3 className="bs-chronology__title">
            <Link href={item.href} prefetch={false} className="bs-chronology__title-link">
              {item.title}
            </Link>
          </h3>
          {item.summary ? <p className="bs-chronology__summary">{item.summary}</p> : null}
          <Link href={item.href} prefetch={false} className="bs-chronology__cta">
            <span>{item.hasExplainer ? 'Read plain-language explainer' : 'Open record'}</span>
            <FontAwesomeIcon icon={faArrowRight} className="bs-ico" aria-hidden="true" />
          </Link>
        </article>
      ))}
    </div>
  );
}

export default async function LawPage({ searchParams }: LawPageProps) {
  const { view } = await loadLawBrowse(searchParams);
  const showEraRail = view.groups.length > 0;

  return (
    <main id="main" className="bs-surface bs-surface--obsidian">
      <header className="bs-opener">
        <div className="bs-opener__inner">
          <p className="bs-kicker">
            <FontAwesomeIcon icon={faScroll} className="bs-ico bs-ico--copper" aria-hidden="true" />
            <span>Reference · Legal Chronology</span>
          </p>
          <h1 className="bs-opener__title">Law</h1>
          <p className="bs-opener__lede">
            Statutes, constitutional amendments, and court decisions that shaped what Black
            Americans could build, own, attend, and vote for, written in plain language with full
            citations.
          </p>
          <div className="bs-opener__meta">
            <span>{view.totalAvailable.toLocaleString('en-US')} statutes and court rulings</span>
            <span>{LAW_ERAS.length} historical periods</span>
          </div>
        </div>
      </header>
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio">
        <div className={`bs-folio__layout${showEraRail ? '' : ' bs-folio__layout--wide'}`}>
          <div>
            {/* Search, Kind, Topic & Sort Controls */}
            <form
              action="/law"
              method="get"
              role="search"
              aria-label="Search statutes and court rulings"
              style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}
            >
              {view.kind !== 'all' ? <input type="hidden" name="kind" value={view.kind} /> : null}
              {view.topic !== 'all' ? (
                <input type="hidden" name="topic" value={view.topic} />
              ) : null}
              {view.sort !== 'chronological' ? (
                <input type="hidden" name="sort" value={view.sort} />
              ) : null}
              <label htmlFor="law-search-q" className="ds-visually-hidden">
                Search statutes and court rulings
              </label>
              <input
                id="law-search-q"
                name="q"
                type="search"
                defaultValue={view.q}
                placeholder="Search title, citation, or summary"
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

            <div className="bs-law-filters">
              {(
                [
                  ['chronological', 'Chronological'],
                  ['recent', 'Most recent'],
                  ['title', 'Title, A to Z'],
                ] as const
              ).map(([key, label]) => (
                <Link
                  key={key}
                  href={lawBrowseHref({ ...view, sort: key })}
                  prefetch={false}
                  className={`bs-btn bs-btn--sm ${view.sort === key ? 'bs-btn--primary' : 'bs-btn--light'}`}
                >
                  {label}
                </Link>
              ))}
              {view.isFiltered ? (
                <Link href="/law" prefetch={false} className="bs-btn bs-btn--sm bs-btn--light">
                  <FontAwesomeIcon icon={faXmark} className="bs-ico" aria-hidden="true" />
                  <span>Reset filters</span>
                </Link>
              ) : null}
            </div>

            {view.kindOptions.length > 1 ? (
              <div className="bs-law-filters" aria-label="Filter by legal instrument">
                <Link
                  href={lawBrowseHref({ ...view, kind: 'all' })}
                  prefetch={false}
                  className={`bs-btn bs-btn--sm ${view.kind === 'all' ? 'bs-btn--primary' : 'bs-btn--light'}`}
                >
                  All types
                </Link>
                {view.kindOptions.map((option) => (
                  <Link
                    key={option.value}
                    href={lawBrowseHref({ ...view, kind: option.value })}
                    prefetch={false}
                    className={`bs-btn bs-btn--sm ${view.kind === option.value ? 'bs-btn--primary' : 'bs-btn--light'}`}
                  >
                    {formatFacetLabel(option.value)} ({option.count})
                  </Link>
                ))}
              </div>
            ) : null}

            {/* Era-grouped Chronology, Flat A-to-Z list, or Empty State */}
            {view.items.length === 0 ? (
              <section className="bs-section">
                <div className="bs-section__head">
                  <h2 className="bs-section__title">No matching entries</h2>
                </div>
                <p className="bs-chronology__summary">
                  No statutes or rulings match the current search and filters.
                </p>
                <p style={{ marginTop: 12 }}>
                  <Link href="/law" prefetch={false} className="bs-btn bs-btn--sm bs-btn--primary">
                    Show all {view.totalAvailable.toLocaleString('en-US')} entries
                  </Link>
                </p>
              </section>
            ) : view.groups.length > 0 ? (
              view.groups.map((group) => (
                <section key={group.era.id} id={group.era.id} className="bs-section">
                  <div className="bs-section__head">
                    <h2 className="bs-section__title">{group.era.name}</h2>
                    <span className="bs-section__meta">
                      {group.items.length} {group.items.length === 1 ? 'entry' : 'entries'}
                    </span>
                  </div>
                  <ChronologyItems items={group.items} />
                </section>
              ))
            ) : (
              <section className="bs-section" aria-label="All entries, A to Z">
                <div className="bs-section__head">
                  <h2 className="bs-section__title">All entries, A to Z</h2>
                  <span className="bs-section__meta">
                    {view.items.length} {view.items.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
                <ChronologyItems items={view.items} />
              </section>
            )}
          </div>

          {showEraRail ? (
            <aside className="bs-folio__rail" aria-label="Jump to historical era">
              <div className="bs-folio__card">
                <p className="bs-folio__card-title">Jump to era</p>
                <ol className="bs-law-era-list">
                  {view.groups.map((group) => (
                    <li key={group.era.id}>
                      <a href={`#${group.era.id}`} className="bs-law-era-link">
                        <span>{group.era.name}</span>
                        <span className="bs-law-era-link__count">{group.items.length}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            </aside>
          ) : null}
        </div>
      </div>
    </main>
  );
}
