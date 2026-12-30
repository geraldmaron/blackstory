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
  readonly searchParams: Promise<{ readonly state?: string; readonly q?: string }>;
};

export default async function HbcusPage({ searchParams }: HbcuPageProps) {
  const params = await searchParams;
  const activeState = (params.state ?? '').trim().toUpperCase();
  const query = (params.q ?? '').trim();
  const items = filterHbcuRoster({ stateCode: activeState || null, query: query || null });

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
            <Link href="/presidents" className="bs-chip">
              Federal HBCU funding ledger
            </Link>
            <Link href="/data?topic=Education" className="bs-chip">
              Education attainment data
            </Link>
          </div>
        </div>
      </header>

      <section className="bs-section" aria-label="Filter HBCUs by state">
        <div className="bs-container">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1.5rem' }}>
            <Link
              href="/hbcus"
              className={`bs-chip${!activeState ? ' bs-chip--active' : ''}`}
              aria-current={!activeState ? 'page' : undefined}
            >
              All ({HBCU_ROSTER.length})
            </Link>
            {HBCU_STATES.map((st) => (
              <Link
                key={st.code}
                href={`/hbcus?state=${encodeURIComponent(st.code)}`}
                className={`bs-chip${activeState === st.code ? ' bs-chip--active' : ''}`}
                aria-current={activeState === st.code ? 'page' : undefined}
              >
                {st.code} ({st.count})
              </Link>
            ))}
          </div>

          <p className="bs-meta" style={{ marginBottom: '1rem' }}>
            Showing {items.length} of {HBCU_ROSTER.length} institutions
            {activeState ? ` in ${activeState}` : ''}. Source: {HBCU_ROSTER_PROVENANCE.sourceLabel}.
          </p>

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
                  borderRadius: '6px',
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
                  <h2 style={{ margin: 0, fontSize: '1.05rem' }}>
                    {inst.entityId ? (
                      <Link href={`/entity/${encodeURIComponent(inst.entityId)}`}>{inst.name}</Link>
                    ) : (
                      inst.name
                    )}
                  </h2>
                  <span className="bs-meta">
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
        </div>
      </section>
    </main>
  );
}
