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

export default async function LawPage({ searchParams }: LawPageProps) {
  const { view } = await loadLawBrowse(searchParams);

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
        <div className="bs-folio__layout">
          <div>
            {/* Order & Filter Bar */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 32 }}>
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

            {/* Era-grouped Vertical Chronology */}
            {view.groups.map((group) => (
              <section key={group.era.id} id={group.era.id} className="bs-section">
                <div className="bs-section__head">
                  <h2 className="bs-section__title">{group.era.name}</h2>
                  <span className="bs-section__meta">
                    {group.items.length} {group.items.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>

                <div className="bs-chronology">
                  {group.items.map((item) => (
                    <article key={item.id} className="bs-chronology__item">
                      <span className="bs-chronology__year">
                        {item.effectiveYear ?? 'Undated'}
                        {item.citation ? ` · ${item.citation}` : ''}
                      </span>
                      <h3
                        style={{
                          margin: '0 0 8px',
                          fontFamily: 'var(--ds-font-display), system-ui, sans-serif',
                          fontSize: 'var(--ds-text-title)',
                          fontWeight: 700,
                        }}
                      >
                        <Link
                          href={item.href}
                          prefetch={false}
                          style={{ color: 'var(--bs-folio-text)', textDecoration: 'none' }}
                        >
                          {item.title}
                        </Link>
                      </h3>
                      {item.summary ? (
                        <p
                          style={{
                            margin: '0 0 12px',
                            fontFamily: 'var(--ds-font-editorial), Georgia, serif',
                            fontSize: 'var(--ds-text-body)',
                            lineHeight: 1.55,
                            color: 'var(--bs-folio-muted)',
                            maxWidth: '64ch',
                          }}
                        >
                          {item.summary}
                        </p>
                      ) : null}
                      <Link
                        href={item.href}
                        prefetch={false}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontFamily: 'var(--ds-font-mono), monospace',
                          fontSize: 'var(--ds-text-micro)',
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                          color: 'var(--bs-folio-accent)',
                          textDecoration: 'none',
                        }}
                      >
                        <span>
                          {item.hasExplainer ? 'Read plain-language explainer' : 'Open record'}
                        </span>
                        <FontAwesomeIcon
                          icon={faArrowRight}
                          className="bs-ico"
                          aria-hidden="true"
                        />
                      </Link>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <aside className="bs-folio__rail" aria-label="Jump to historical era">
            <div className="bs-folio__card">
              <p className="bs-folio__card-title">Jump to era</p>
              <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
                {view.groups.map((group) => (
                  <li key={group.era.id}>
                    <a
                      href={`#${group.era.id}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 'var(--ds-text-caption)',
                        color: 'var(--bs-folio-text)',
                        textDecoration: 'none',
                      }}
                    >
                      <span>{group.era.name}</span>
                      <span
                        style={{
                          fontFamily: 'var(--ds-font-mono), monospace',
                          color: 'var(--bs-folio-muted)',
                        }}
                      >
                        {group.items.length}
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
