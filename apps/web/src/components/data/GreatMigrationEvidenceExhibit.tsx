'use client';

/**
 * Interactive flat-matte Great Migration relational evidence exhibit (`/data`).
 *
 * Implements the four-lane visual-essay material grammar (`docs/ui/patterns-visual-essay.md`)
 * over a frozen content-addressed exhibit blob (`FrozenEvidenceExhibit<GreatMigrationExhibitPayload>`):
 *   - Observed decennial Census regional and state Black resident stocks (1900 to 2020)
 *   - Observed USDA Census of Agriculture Black principal farm operators (1900 to 1997, marking
 *     1959 as the end of separate sharecropper enumeration)
 *   - Scope-locked metropolitan IV studies (Boustan 2010 across 68 non-Southern SMSAs;
 *     Derenoncourt 2022 across 130 non-Southern commuting zones) refusing Mode 4 local transfer
 *   - Explicit coverage-manifest status for unmeasured (1910-1949 county migration) and
 *     rights-gated (IPUMS NHGIS / UW-Madison APL) series.
 */
import React, { useMemo, useState } from 'react';
import { evaluateStudyDisplayEligibility } from '@repo/domain/statistics/study-scope-guard';
import type {
  CoverageCellState,
  FrozenEvidenceExhibit,
  GreatMigrationExhibitPayload,
  RaceUniverseLabel,
} from '@repo/domain/statistics';
import './relational-evidence-exhibits.css';

void React;

type MigrationLens = 'regional' | 'agriculture' | 'studies';

function formatRaceUniverse(label: RaceUniverseLabel | 'not_measured'): string {
  switch (label) {
    case 'negro':
      return 'Census label: Negro';
    case 'nonwhite':
      return 'Census label: Nonwhite';
    case 'black':
      return 'Census label: Black';
    case 'black_alone':
      return 'Census label: Black alone';
    case 'black_nh':
      return 'Census label: Black non-Hispanic';
    case 'multiracial':
      return 'Census label: Multiracial';
    case 'not_measured':
      return 'Not measured in public record';
    default:
      return `Census label: ${label}`;
  }
}

function formatManifestBadge(state: CoverageCellState): {
  readonly label: string;
  readonly className: string;
} {
  switch (state) {
    case 'published':
      return {
        label: 'Published (direct federal)',
        className: 'bs-rel-badge bs-rel-badge--observed',
      };
    case 'partial':
      return { label: 'Partial span', className: 'bs-rel-badge bs-rel-badge--observed' };
    case 'suppressed_small_cell':
      return { label: 'Suppressed (n < 10)', className: 'bs-rel-badge bs-rel-badge--gap' };
    case 'rights_gated':
      return { label: 'Held for written permission', className: 'bs-rel-badge bs-rel-badge--gap' };
    case 'not_measured':
      return { label: 'Not measured historically', className: 'bs-rel-badge bs-rel-badge--gap' };
    case 'not_yet_acquired':
      return { label: 'Archival ingestion pending', className: 'bs-rel-badge bs-rel-badge--gap' };
  }
}

export function GreatMigrationEvidenceExhibit({
  exhibit,
}: {
  readonly exhibit: FrozenEvidenceExhibit<GreatMigrationExhibitPayload>;
}) {
  const { payload } = exhibit;
  const [lens, setLens] = useState<MigrationLens>('regional');
  const [decadeIndex, setDecadeIndex] = useState<number>(() => {
    const idx1970 = payload.regionalShares.findIndex((row) => row.decade === 1970);
    return idx1970 >= 0 ? idx1970 : payload.regionalShares.length - 1;
  });
  const [stateFilter, setStateFilter] = useState<'all' | 'receiving' | 'sending'>('all');

  const activePoint = payload.regionalShares[decadeIndex] ?? payload.regionalShares[0]!;
  const point1910 =
    payload.regionalShares.find((row) => row.decade === 1910) ?? payload.regionalShares[0]!;

  const filteredTrajectories = useMemo(() => {
    if (stateFilter === 'all') return payload.stateTrajectories;
    return payload.stateTrajectories.filter((row) => row.role === stateFilter);
  }, [payload.stateTrajectories, stateFilter]);

  return (
    <article id="great-migration" className="bs-rel-exhibit" aria-labelledby="gm-exhibit-title">
      <header className="bs-rel-head">
        <div className="bs-rel-kicker-row">
          <span className="bs-rel-kicker">Relational Evidence Exhibit · Population & Place</span>
          <span className="bs-rel-hash">
            13 decennial censuses · USDA farm counts · 2 metro studies
          </span>
        </div>
        <h2 id="gm-exhibit-title" className="bs-rel-title">
          {exhibit.title}
        </h2>
        <p className="bs-rel-subtitle">{exhibit.subtitle}</p>
      </header>

      <div className="bs-rel-lanes" role="note" aria-label="In-frame evidence lane key">
        <span className="bs-rel-lanes__title">Evidence lanes</span>
        <span className="bs-rel-badge bs-rel-badge--observed">
          <span className="bs-rel-swatch bs-rel-swatch--observed" aria-hidden="true" />
          Observed Census & USDA enumerations
        </span>
        <span className="bs-rel-badge bs-rel-badge--study">
          <span className="bs-rel-swatch bs-rel-swatch--study" aria-hidden="true" />
          Scoped IV study (68 SMSAs / 130 CZs)
        </span>
        <span className="bs-rel-badge bs-rel-badge--gap">
          <span className="bs-rel-swatch bs-rel-swatch--gap" aria-hidden="true" />
          Regime seam / unmeasured county span
        </span>
      </div>

      <p className="bs-rel-framing">{exhibit.framingNote}</p>

      <div className="bs-rel-toolbar">
        <div className="bs-rel-pills" role="tablist" aria-label="Great Migration analytical lens">
          <button
            type="button"
            role="tab"
            aria-selected={lens === 'regional'}
            className={`bs-rel-pill ${lens === 'regional' ? 'is-active' : ''}`}
            onClick={() => setLens('regional')}
          >
            1. Leaving the South & Northern City Growth
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={lens === 'agriculture'}
            className={`bs-rel-pill ${lens === 'agriculture' ? 'is-active' : ''}`}
            onClick={() => setLens('agriculture')}
          >
            2. Collapse of Black Southern Farming
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={lens === 'studies'}
            className={`bs-rel-pill ${lens === 'studies' ? 'is-active' : ''}`}
            onClick={() => setLens('studies')}
          >
            3. White Flight, Mobility Backlash & Coverage
          </button>
        </div>
      </div>

      {lens === 'regional' ? (
        <div className="bs-rel-grid">
          <div className="bs-rel-plate">
            <div className="bs-rel-plate__head">
              <span className="bs-rel-plate__label">
                Selected Census Year: {activePoint.decade}
              </span>
              <span className="bs-rel-badge bs-rel-badge--observed">
                {formatRaceUniverse(activePoint.raceUniverseLabel)}
              </span>
            </div>

            <p className="bs-rel-study__body">
              Between 1910 and 1970, roughly six million Black southerners left Jim Crow tenancy,
              convict leasing, and disfranchisement for northern, midwestern, and western cities,
              lowering the South from 89.03% to 53.01% of Black America before post-1990 return
              migration lifted the South back to 57.37% in 2020.
            </p>

            <div className="bs-rel-slider-row">
              <label htmlFor="gm-decade-slider" className="bs-rel-slider-label">
                <span>1900</span>
                <span>Inspect decade ({activePoint.decade})</span>
                <span>2020</span>
              </label>
              <input
                id="gm-decade-slider"
                className="bs-rel-range"
                type="range"
                min={0}
                max={payload.regionalShares.length - 1}
                step={1}
                value={decadeIndex}
                onChange={(event) => setDecadeIndex(Number(event.target.value))}
              />
            </div>

            <div className="bs-rel-kpis">
              <div className="bs-rel-kpi">
                <span className="bs-rel-kpi__label">Census South share</span>
                <span className="bs-rel-kpi__value bs-rel-kpi__value--accent">
                  {activePoint.southPct.toFixed(2)}%
                </span>
                <span className="bs-rel-kpi__sub">
                  {activePoint.decade === 1910
                    ? 'Pre-migration baseline (89.03%)'
                    : `${(activePoint.southPct - point1910.southPct).toFixed(2)} pp vs. 1910`}
                </span>
              </div>
              <div className="bs-rel-kpi">
                <span className="bs-rel-kpi__label">Non-South share</span>
                <span className="bs-rel-kpi__value">
                  {(100 - activePoint.southPct).toFixed(2)}%
                </span>
                <span className="bs-rel-kpi__sub">
                  NE {activePoint.northeastPct}% · MW {activePoint.midwestPct}% · W{' '}
                  {activePoint.westPct}%
                </span>
              </div>
              <div className="bs-rel-kpi">
                <span className="bs-rel-kpi__label">National Black total</span>
                <span className="bs-rel-kpi__value">
                  {(activePoint.totalBlackPopulation / 1_000_000).toFixed(2)}M
                </span>
                <span className="bs-rel-kpi__sub">
                  {activePoint.totalBlackPopulation.toLocaleString('en-US')} enumerated
                </span>
              </div>
              <div className="bs-rel-kpi">
                <span className="bs-rel-kpi__label">Southern headcount growth</span>
                <span className="bs-rel-kpi__value">
                  {payload.confederateStockParadox.grewCount1910To1960} of{' '}
                  {payload.confederateStockParadox.totalConfederateStates}
                </span>
                <span className="bs-rel-kpi__sub">
                  Former Confederate states still grew in raw Black count (1910 to 1960)
                </span>
              </div>
            </div>

            {activePoint.seamNote ? (
              <div className="bs-rel-plate bs-rel-plate--gap">
                <span className="bs-rel-plate__label">Measurement Regime Seam</span>
                <p className="bs-rel-study__body">{activePoint.seamNote}</p>
              </div>
            ) : null}
          </div>

          <div className="bs-rel-plate">
            <div className="bs-rel-plate__head">
              <span className="bs-rel-plate__label">
                Regional Distribution of Enumerated Black Population (1900 to 2020)
              </span>
              <span className="bs-rel-badge bs-rel-badge--observed">
                U.S. Census twps0056 & PL 94-171
              </span>
            </div>

            <svg
              className="bs-rel-svg"
              viewBox="0 0 620 230"
              role="img"
              aria-label="Stacked regional shares of U.S. Black population from 1900 to 2020"
            >
              {payload.regionalShares.map((pt, idx) => {
                const x = 36 + idx * 44;
                const barWidth = 28;
                const hTotal = 160;
                const hSouth = (pt.southPct / 100) * hTotal;
                const hMw = (pt.midwestPct / 100) * hTotal;
                const hNe = (pt.northeastPct / 100) * hTotal;
                const hWest = Math.max(0, hTotal - hSouth - hMw - hNe);
                const yBase = 190;
                const isSelected = idx === decadeIndex;

                return (
                  <g key={pt.decade}>
                    <rect
                      x={x}
                      y={yBase - hSouth}
                      width={barWidth}
                      height={hSouth}
                      fill="var(--ds-accent)"
                      opacity={isSelected ? 1 : 0.72}
                    />
                    <rect
                      x={x}
                      y={yBase - hSouth - hMw}
                      width={barWidth}
                      height={hMw}
                      fill="var(--ds-ink)"
                      opacity={isSelected ? 0.9 : 0.55}
                    />
                    <rect
                      x={x}
                      y={yBase - hSouth - hMw - hNe}
                      width={barWidth}
                      height={hNe}
                      fill="var(--ds-border-control)"
                      opacity={isSelected ? 0.95 : 0.65}
                    />
                    <rect
                      x={x}
                      y={yBase - hTotal}
                      width={barWidth}
                      height={hWest}
                      fill="var(--ds-reg-sand)"
                    />
                    {isSelected ? (
                      <rect
                        x={x - 2}
                        y={yBase - hTotal - 2}
                        width={barWidth + 4}
                        height={hTotal + 4}
                        fill="none"
                        stroke="var(--ds-ink)"
                        strokeWidth={1.5}
                      />
                    ) : null}
                    <text
                      x={x + barWidth / 2}
                      y={208}
                      textAnchor="middle"
                      fontSize="11"
                      fontFamily="var(--ds-font-mono), monospace"
                      fill="var(--ds-ink-muted)"
                    >
                      {pt.decade}
                    </text>
                    {pt.decade === 1910 || pt.decade === 1970 || pt.decade === 2020 ? (
                      <text
                        x={x + barWidth / 2}
                        y={yBase - hSouth + 14}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="700"
                        fontFamily="var(--ds-font-mono), monospace"
                        fill="var(--ds-reg-white)"
                      >
                        {Math.round(pt.southPct)}%
                      </text>
                    ) : null}
                  </g>
                );
              })}
              <text
                x={36}
                y={18}
                fontSize="11"
                fontFamily="var(--ds-font-mono), monospace"
                fill="var(--ds-ink-muted)"
              >
                Copper: South · Ink: Midwest · Stone: Northeast · Sand: West (2000+ Black-alone
                seam)
              </text>
            </svg>

            <div className="bs-rel-plate__head">
              <span className="bs-rel-plate__label">Spotlight Receiving & Sending States</span>
              <div className="bs-rel-pills">
                {(['all', 'receiving', 'sending'] as const).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    className={`bs-rel-pill ${stateFilter === filter ? 'is-active' : ''}`}
                    onClick={() => setStateFilter(filter)}
                  >
                    {filter === 'all'
                      ? 'All 11 states'
                      : filter === 'receiving'
                        ? '7 receiving states'
                        : '4 sending states'}
                  </button>
                ))}
              </div>
            </div>

            <div className="bs-rel-table-wrap">
              <table className="bs-rel-table">
                <thead>
                  <tr>
                    <th scope="col">State</th>
                    <th scope="col">Role</th>
                    <th scope="col" className="bs-rel-num">
                      1910 Black
                    </th>
                    <th scope="col" className="bs-rel-num">
                      1940 Black
                    </th>
                    <th scope="col" className="bs-rel-num">
                      1970 Black
                    </th>
                    <th scope="col" className="bs-rel-num">
                      1910 to 1970 Share
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTrajectories.map((st) => (
                    <tr key={st.stateFips}>
                      <td>{st.stateName}</td>
                      <td>{st.role === 'receiving' ? 'Destination' : 'Southern origin'}</td>
                      <td className="bs-rel-num">{st.black1910.toLocaleString('en-US')}</td>
                      <td className="bs-rel-num">{st.black1940.toLocaleString('en-US')}</td>
                      <td className="bs-rel-num">{st.black1970.toLocaleString('en-US')}</td>
                      <td className="bs-rel-num">
                        {st.shareOfState1910Pct}% to {st.shareOfState1970Pct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {lens === 'agriculture' ? (
        <div className="bs-rel-plate">
          <div className="bs-rel-plate__head">
            <span className="bs-rel-plate__label">
              USDA Census of Agriculture: Black Principal Farm Operators (1900 to 1997)
            </span>
            <span className="bs-rel-badge bs-rel-badge--gap">
              Post-1959 sharecroppers: not measured
            </span>
          </div>
          <p className="bs-rel-study__body">
            In 1920, 925,708 Black principal farm operators worked 14.36% of all U.S. farms, roughly
            three-quarters of them laboring on land they did not own as tenants or sharecroppers. By
            1959, the final Census of Agriculture to count sharecroppers separately, that total had
            fallen to 272,541, and by 1997 it stood at 18,451 (0.97% of U.S. farms) after decades of
            rural credit exclusion, cotton mechanization, and heirs&apos;-property loss. Post-2002
            USDA multi-producer counts use a broader unit of analysis and are kept separate from
            this single-operator series.
          </p>
          <div className="bs-rel-table-wrap">
            <table className="bs-rel-table">
              <thead>
                <tr>
                  <th scope="col">Census Year</th>
                  <th scope="col" className="bs-rel-num">
                    Black Principal Operators
                  </th>
                  <th scope="col" className="bs-rel-num">
                    All U.S. Farms
                  </th>
                  <th scope="col" className="bs-rel-num">
                    Black Share
                  </th>
                  <th scope="col">Measurement Regime & Seam Note</th>
                </tr>
              </thead>
              <tbody>
                {payload.agriculturalPushSpine.map((row) => (
                  <tr key={row.year}>
                    <td>{row.year}</td>
                    <td className="bs-rel-num">
                      {row.blackPrincipalOperators.toLocaleString('en-US')}
                    </td>
                    <td className="bs-rel-num">{row.totalUsFarms.toLocaleString('en-US')}</td>
                    <td className="bs-rel-num">{row.blackShareOfUsFarmsPct.toFixed(2)}%</td>
                    <td>{row.regimeNote ?? row.seriesBasis.replaceAll('_', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {lens === 'studies' ? (
        <div className="bs-rel-plate">
          <div className="bs-rel-plate__head">
            <span className="bs-rel-plate__label">
              What Met Migrants in Northern & Western Metros (Scoped IV Studies)
            </span>
          </div>
          <p className="bs-rel-study__body">
            Moving north raised first-generation Black migrants&apos; wages relative to staying in
            the Jim Crow South, yet destination metros responded with white suburban departure,
            municipal boundary fragmentation, and shifts toward local policing that reduced upward
            mobility for later Black cohorts growing up in those regions. Each study below is locked
            to the metropolitan or commuting-zone universe where it was estimated and cannot be
            multiplied onto a single neighborhood.
          </p>
          <div className="bs-rel-studies">
            {exhibit.studies.map((study) => {
              const localCheck = evaluateStudyDisplayEligibility(study, {
                jurisdictionId: 'neighborhood:chicago-bronzeville',
                geographyKind: 'neighborhood',
              });
              return (
                <div key={study.id} className="bs-rel-study">
                  <span className="bs-rel-badge bs-rel-badge--study">
                    {localCheck.scopeBadgeLabel}
                  </span>
                  <h3 className="bs-rel-study__title">{study.title}</h3>
                  <span className="bs-rel-study__meta">
                    {study.citationShort} · Strategy:{' '}
                    {study.identificationStrategy.replaceAll('_', ' ')}
                  </span>
                  <p className="bs-rel-study__body">{study.treatmentSummary}.</p>
                  <p className="bs-rel-study__limit">
                    <strong>Scope boundary:</strong> {study.limitations[0]} Rival context:{' '}
                    {study.rivalContextNote}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="bs-rel-plate__head">
            <span className="bs-rel-plate__label">Cell-Completeness & Rights Manifest</span>
          </div>
          <div className="bs-rel-manifest">
            {exhibit.expectedManifestCells.map((cellKey) => {
              const state = exhibit.coverageManifest.cells[cellKey] ?? 'not_yet_acquired';
              const badge = formatManifestBadge(state);
              const note = exhibit.coverageManifest.notes?.[cellKey];
              return (
                <div key={cellKey} className="bs-rel-manifest__cell">
                  <span className={badge.className}>{badge.label}</span>
                  <span className="bs-rel-manifest__key">{cellKey}</span>
                  {note ? <span className="bs-rel-manifest__note">{note}</span> : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <footer className="bs-rel-citations" aria-label="Great Migration exhibit sources">
        <span className="bs-rel-citations__title">
          Primary Public Records & Peer-Reviewed DOIs · Snapshot {exhibit.contentHash.slice(0, 12)}{' '}
          ({(exhibit.uncompressedBytes / 1024).toFixed(1)} KB)
        </span>
        <ul className="bs-rel-citations__list">
          {exhibit.citations.map((cite) => (
            <li key={cite.id}>
              <a href={cite.url} target="_blank" rel="noopener noreferrer" className="bs-rel-link">
                {cite.label}
              </a>{' '}
              ({cite.citationKind === 'primary_public_record' ? 'Open federal record' : 'DOI'})
            </li>
          ))}
        </ul>
      </footer>
    </article>
  );
}
