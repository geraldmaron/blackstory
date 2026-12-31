/**
 * `/hbcus`: Canonical directory of all 102 federally designated HBCUs (NCES IPEDS HD2024),
 * reconciled with BlackStory archive records and the federal HBCU funding ledger.
 */
import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import {
  HBCU_ROSTER,
  HBCU_ROSTER_PROVENANCE,
  HBCU_STATES,
  filterHbcuRoster,
} from '@repo/domain/hbcu';
import { buildStaticPageMetadata } from '../../lib/seo/metadata-builders';

void React;

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/hbcus',
  title: 'HBCUs',
  description:
    'All 102 federally designated Historically Black Colleges and Universities (NCES IPEDS HD2024), searchable by state and linked to BlackStory archive records.',
});

type HbcuPageProps = {
  readonly searchParams: Promise<{
    readonly state?: string | string[];
    readonly q?: string | string[];
  }>;
};

function firstParam(raw: string | string[] | undefined): string {
  return (Array.isArray(raw) ? raw[0] : raw) ?? '';
}

function hbcuHref(stateCode: string | null, query: string): string {
  const params = new URLSearchParams();
  if (stateCode) params.set('state', stateCode);
  if (query) params.set('q', query);
  const qs = params.toString();
  return qs ? `/hbcus?${qs}` : '/hbcus';
}

export default async function HbcusPage({ searchParams }: HbcuPageProps) {
  const params = await searchParams;
  const activeState = firstParam(params.state).trim().toUpperCase();
  const query = firstParam(params.q).trim();
  const items = filterHbcuRoster({ stateCode: activeState || null, query: query || null });
  const hasFilters = Boolean(activeState || query);

  return (
    <main id="main" className="bs-surface bs-surface--paper">
      <header className="bs-opener bs-opener--compact">
        <div className="bs-opener__inner">
          <p className="bs-kicker">
            <span>Reference · {HBCU_ROSTER_PROVENANCE.sourceLabel}</span>
          </p>
          <h1 className="bs-opener__title">Historically Black Colleges and Universities</h1>
          <p className="bs-opener__lede">
            {HBCU_ROSTER.length} federally designated HBCUs across{' '}
            {HBCU_ROSTER_PROVENANCE.jurisdictionSummary}.{' '}
            {HBCU_ROSTER_PROVENANCE.publishedArchiveMatches} link directly to published BlackStory
            archive records.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1rem' }}>
            <Link
              href="/presidents?view=funding"
              className="ds-button"
              style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
            >
              Federal HBCU funding ledger
            </Link>
            <Link
              href="/data?topic=Education"
              className="ds-button"
              style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
            >
              Education attainment data
            </Link>
          </div>
        </div>
      </header>

      <div className="bs-folio">
        <div className="bs-folio__layout bs-folio__layout--wide">
          <section className="bs-section" aria-label="Search and filter HBCUs">
            <div className="bs-container">
              <form
                method="get"
                action="/hbcus"
                role="search"
                aria-label="Search HBCUs"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'end',
                  gap: '0.75rem',
                  marginBottom: '1.25rem',
                }}
              >
                {activeState ? <input type="hidden" name="state" value={activeState} /> : null}
                <div style={{ flex: '1 1 16rem', display: 'grid', gap: '0.35rem' }}>
                  <label
                    htmlFor="hbcu-search"
                    style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--ds-ink)' }}
                  >
                    Search institutions
                  </label>
                  <input
                    id="hbcu-search"
                    name="q"
                    type="search"
                    defaultValue={query}
                    placeholder="Name, city, or IPEDS ID"
                    style={{
                      minHeight: '2.75rem',
                      padding: '0.5rem 0.75rem',
                      border: '1px solid var(--ds-border-control)',
                      borderRadius: '8px',
                      background: 'var(--ds-surface)',
                      color: 'var(--ds-ink)',
                      fontSize: '1rem',
                    }}
                  />
                </div>
                <button
                  type="submit"
                  style={{
                    minHeight: '2.75rem',
                    padding: '0.5rem 1.25rem',
                    border: '1px solid var(--ds-ink)',
                    borderRadius: '8px',
                    background: 'var(--ds-ink)',
                    color: 'var(--ds-canvas)',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Search
                </button>
                {hasFilters ? (
                  <Link
                    href="/hbcus"
                    style={{
                      minHeight: '2.75rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '0.5rem 0.75rem',
                      color: 'var(--ds-ink)',
                      textDecoration: 'underline',
                    }}
                  >
                    Clear filters
                  </Link>
                ) : null}
              </form>

              <div
                role="navigation"
                aria-label="Filter HBCUs by state"
                style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1.5rem' }}
              >
                <Link
                  href={hbcuHref(null, query)}
                  className={`ds-chip${!activeState ? ' ds-chip--selected' : ''}`}
                  aria-current={!activeState ? 'page' : undefined}
                >
                  <span className="ds-chip__label">All ({HBCU_ROSTER.length})</span>
                </Link>
                {HBCU_STATES.map((st) => (
                  <Link
                    key={st.code}
                    href={hbcuHref(st.code, query)}
                    className={`ds-chip${activeState === st.code ? ' ds-chip--selected' : ''}`}
                    aria-current={activeState === st.code ? 'page' : undefined}
                  >
                    <span className="ds-chip__label">
                      {st.code} ({st.count})
                    </span>
                  </Link>
                ))}
              </div>

              <p
                style={{
                  marginBottom: '1rem',
                  fontSize: '0.875rem',
                  color: 'var(--ds-ink-muted)',
                }}
              >
                Showing {items.length} of {HBCU_ROSTER.length} institutions
                {activeState ? ` in ${activeState}` : ''}
                {query ? ` matching "${query}"` : ''}. Source: {HBCU_ROSTER_PROVENANCE.sourceLabel}.
              </p>

              {items.length === 0 ? (
                <div
                  style={{
                    border: '1px solid var(--ds-border)',
                    borderRadius: '8px',
                    padding: '1.5rem',
                    background: 'var(--ds-surface)',
                  }}
                >
                  <p style={{ margin: 0, color: 'var(--ds-ink)' }}>
                    No HBCUs matched your current search or state filter.
                  </p>
                  <p style={{ margin: '0.5rem 0 0', color: 'var(--ds-ink-muted)' }}>
                    <Link
                      href="/hbcus"
                      style={{ textDecoration: 'underline', color: 'var(--ds-ink)' }}
                    >
                      Show all {HBCU_ROSTER.length} institutions
                    </Link>
                  </p>
                </div>
              ) : (
                <ul
                  style={{
                    listStyle: 'none',
                    padding: 0,
                    margin: 0,
                    display: 'grid',
                    gap: '0.75rem',
                  }}
                >
                  {items.map((inst) => (
                    <li
                      key={inst.unitId}
                      style={{
                        border: '1px solid var(--ds-border)',
                        borderRadius: '8px',
                        padding: '1rem',
                        background: 'var(--ds-surface)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          alignItems: 'baseline',
                        }}
                      >
                        <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--ds-ink)' }}>
                          {inst.entityId ? (
                            <Link
                              href={`/entity/${encodeURIComponent(inst.entityId)}`}
                              style={{ color: 'var(--ds-ink)' }}
                            >
                              {inst.name}
                            </Link>
                          ) : (
                            inst.name
                          )}
                        </h2>
                        <span style={{ fontSize: '0.875rem', color: 'var(--ds-ink-muted)' }}>
                          {inst.city}, {inst.stateCode} · IPEDS {inst.unitId}
                        </span>
                      </div>
                      {inst.archiveSummary ? (
                        <p style={{ margin: '0.5rem 0 0', color: 'var(--ds-ink-muted)' }}>
                          {inst.archiveSummary}
                        </p>
                      ) : (
                        <p style={{ margin: '0.5rem 0 0', color: 'var(--ds-ink-muted)' }}>
                          Federally designated HBCU recorded in NCES IPEDS HD2024 ({inst.address},{' '}
                          {inst.city}, {inst.stateCode} {inst.zip}). Archive profile queued.
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
