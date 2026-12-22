'use client';

/**
 * Editorial Presidential Index for `/presidents`.
 *
 * - Four toggleable views: Cards, List, Visual Plot (Timeline & Advances-vs-Harms), and Matrix.
 * - Two scoring lenses: Structural Weight (weights constitutional/landmark statutes and core
 *   rights above reversible executive orders) and Equal Weight (raw -2 to +2 baseline).
 * - Non-shifting slide-over Evidence Inspector Drawer so inspecting any president or vector
 *   never moves or reflows the main page.
 */
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faCalculator,
  faChartColumn,
  faCube,
  faGrip,
  faLandmark,
  faList,
  faSliders,
  faTableCells,
  faUserLock,
} from '@fortawesome/free-solid-svg-icons';
import type { PresidentialContextEntry } from '../../../lib/presidents/presidential-context';
import {
  IMPACT_VECTORS,
  INSTRUMENT_TIERS,
  PRESIDENTIAL_ERAS,
  SCORE_LABELS,
  SCORE_SHORT,
  VECTOR_DOMAIN_WEIGHTS,
  extractLatestTermStart,
  formatSignedScore,
  selectScoreView,
  type ImpactVectorKey,
  type PresidentialScoreBreakdown,
  type ScoringLens,
  type StructuralScoreView,
  type VectorScoreState,
} from '../../../lib/presidents/presidential-scoring';
import { IMPACT_VECTOR_ICONS } from '../../../components/presidents/vector-icons';
import { PresidentsVisualPlot } from '../../../components/presidents/PresidentsVisualPlot';
import { PresidentsFundingLedger } from '../../../components/presidents/PresidentsFundingLedger';
import { PresidentsReliefExhibit } from '../../../components/presidents/PresidentsReliefExhibit';
import { PresidentInspectorDrawer } from '../../../components/presidents/PresidentInspectorDrawer';

void React;

export type PresidentGalleryItem = {
  readonly entry: PresidentialContextEntry;
  readonly scorecard?: PresidentialScoreBreakdown | undefined;
};

type ViewMode = 'cards' | 'list' | 'plot' | 'matrix' | 'funding' | 'relief';
type SortMode = 'newest' | 'oldest' | 'highest_index' | 'lowest_index' | 'most_harms';
type FilterMode = 'all' | 'enslaved_any' | ImpactVectorKey;

function stateCssClass(state: VectorScoreState): string {
  if (state === 2) return 'bs-vec-cell--pos2';
  if (state === 1) return 'bs-vec-cell--pos1';
  if (state === 0) return 'bs-vec-cell--mixed';
  if (state === -1) return 'bs-vec-cell--neg1';
  if (state === -2) return 'bs-vec-cell--neg2';
  if (state === 'not_applicable') return 'bs-vec-cell--na';
  return 'bs-vec-cell--empty';
}

function stateAccessibleLabel(label: string, state: VectorScoreState): string {
  if (state === 'not_applicable') return `${label}: Not applicable in this era`;
  if (state === 'no_documented_action') return `${label}: No major documented act`;
  return `${label}: ${SCORE_LABELS[state]}`;
}

function ScoreBalanceBar({ score }: { readonly score: StructuralScoreView }) {
  const maxPts = Math.max(score.maxPoints, 1);
  const advPct = Math.min(100, Math.round((score.advances / maxPts) * 100));
  const harmPct = Math.min(100, Math.round((score.harms / maxPts) * 100));

  return (
    <div className="bs-pres-bar" aria-hidden="true">
      <span className="bs-pres-bar__track">
        {advPct > 0 ? <span className="bs-pres-bar__adv" style={{ width: `${advPct}%` }} /> : null}
        {harmPct > 0 ? (
          <span className="bs-pres-bar__harm" style={{ width: `${harmPct}%` }} />
        ) : null}
      </span>
    </div>
  );
}

export function PresidentsGallery({ items }: { readonly items: readonly PresidentGalleryItem[] }) {
  const [view, setView] = useState<ViewMode>('cards');
  const [lens, setLens] = useState<ScoringLens>('structural');
  const [sort, setSort] = useState<SortMode>('newest');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');
  const [inspectedSlug, setInspectedSlug] = useState<string | null>(null);
  const [focusVector, setFocusVector] = useState<ImpactVectorKey | null>(null);

  const openInspector = (slug: string, vector: ImpactVectorKey | null = null) => {
    setInspectedSlug(slug);
    setFocusVector(vector);
  };

  const enslavedTotal = useMemo(
    () =>
      items.filter(
        ({ scorecard }) =>
          scorecard?.enslavementFlag === 'enslaved_in_office' ||
          scorecard?.enslavementFlag === 'enslaved_before_office',
      ).length,
    [items],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();

    const filtered = items.filter(({ entry, scorecard }) => {
      if (filter === 'enslaved_any') {
        if (
          scorecard?.enslavementFlag !== 'enslaved_in_office' &&
          scorecard?.enslavementFlag !== 'enslaved_before_office'
        ) {
          return false;
        }
      } else if (filter !== 'all') {
        const cell = scorecard?.cellsByKey[filter];
        if (!cell || typeof cell.state !== 'number') return false;
      }

      if (q) {
        const actsText = scorecard
          ? scorecard.cells
              .map((c) =>
                c.assessment ? `${c.label} ${c.assessment.act} ${c.assessment.note}` : '',
              )
              .join(' ')
          : '';
        const hay =
          `${entry.title} ${entry.eraLabel} ${entry.positionLabel} ${entry.summary} ${actsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sort === 'newest') {
        const aL = extractLatestTermStart(a.entry.eraLabel, a.entry.termStart);
        const bL = extractLatestTermStart(b.entry.eraLabel, b.entry.termStart);
        return bL - aL || b.entry.termEnd - a.entry.termEnd || b.entry.position - a.entry.position;
      }
      if (sort === 'oldest') {
        return a.entry.position - b.entry.position || a.entry.termStart - b.entry.termStart;
      }
      const aScore = a.scorecard ? selectScoreView(a.scorecard, lens) : undefined;
      const bScore = b.scorecard ? selectScoreView(b.scorecard, lens) : undefined;
      if (sort === 'highest_index') {
        const diff = (bScore?.netIndex ?? -999) - (aScore?.netIndex ?? -999);
        return diff !== 0 ? diff : (bScore?.advances ?? 0) - (aScore?.advances ?? 0);
      }
      if (sort === 'lowest_index') {
        const diff = (aScore?.netIndex ?? 999) - (bScore?.netIndex ?? 999);
        return diff !== 0 ? diff : (bScore?.harms ?? 0) - (aScore?.harms ?? 0);
      }
      const diff = (bScore?.harms ?? 0) - (aScore?.harms ?? 0);
      return diff !== 0 ? diff : (aScore?.netIndex ?? 0) - (bScore?.netIndex ?? 0);
    });

    return sorted;
  }, [items, filter, query, sort, lens]);

  const inspectedIndex = useMemo(
    () => (inspectedSlug ? visible.findIndex((i) => i.entry.slug === inspectedSlug) : -1),
    [visible, inspectedSlug],
  );
  const inspectedItem =
    inspectedIndex >= 0
      ? visible[inspectedIndex]
      : inspectedSlug
        ? items.find((i) => i.entry.slug === inspectedSlug)
        : undefined;

  return (
    <div className="bs-pres-shell">
      {/* Scoring Methodology Explainer */}
      <section className="bs-pres-calculus" aria-labelledby="pres-calculus-heading">
        <div className="bs-pres-calculus__head">
          <div>
            <p className="bs-kicker bs-kicker--light" style={{ margin: '0 0 6px' }}>
              <FontAwesomeIcon
                icon={faCalculator}
                className="bs-ico bs-ico--copper"
                aria-hidden="true"
              />
              <span>Scoring Methodology</span>
            </p>
            <h2 id="pres-calculus-heading" className="bs-pres-calculus__title">
              How every president is evaluated
            </h2>
          </div>
          <p className="bs-pres-calculus__pill">
            {lens === 'structural'
              ? 'Structural Weight · Constitutional > Statutory > Executive'
              : 'Equal Weight · Raw -2 to +2 per era area'}
          </p>
        </div>

        <p className="bs-pres-calculus__copy">
          Each president is scored across up to <strong>12 documented impact areas</strong>. By
          default, the <strong>Structural Weight</strong> lens weights constitutional amendments and
          landmark statutes (2.0x) and core rights domains (1.5x to 1.6x) higher than reversible
          executive orders (0.75x) or rhetoric (0.4x), so ending slavery or passing the Voting
          Rights Act is not equated with a single appointment or executive order. Switch to{' '}
          <strong>Equal Weight</strong> anytime to compare the unweighted tally. Personal
          enslavement is always flagged outside arithmetic.
        </p>

        <div className="bs-pres-legend" role="list" aria-label="Area score scale">
          <span role="listitem" className="bs-vec-legend-pill bs-vec-cell--pos2">
            <span className="bs-vec-pill-num">+2</span> Structural advance
          </span>
          <span role="listitem" className="bs-vec-legend-pill bs-vec-cell--pos1">
            <span className="bs-vec-pill-num">+1</span> Targeted progress
          </span>
          <span role="listitem" className="bs-vec-legend-pill bs-vec-cell--mixed">
            <span className="bs-vec-pill-num">0</span> Mixed record
          </span>
          <span role="listitem" className="bs-vec-legend-pill bs-vec-cell--neg1">
            <span className="bs-vec-pill-num">-1</span> Rollback
          </span>
          <span role="listitem" className="bs-vec-legend-pill bs-vec-cell--neg2">
            <span className="bs-vec-pill-num">-2</span> Structural harm
          </span>
          <span role="listitem" className="bs-vec-legend-pill bs-vec-cell--empty">
            <span className="bs-vec-pill-num">·</span> No major act
          </span>
          <span role="listitem" className="bs-vec-legend-pill bs-vec-cell--na">
            <span className="bs-vec-pill-num">n/a</span> Out of era
          </span>
        </div>

        <details className="bs-pres-calculus__details">
          <summary className="bs-pres-calculus__summary">
            Read the exact formula, legal durability tiers, era baselines, and all 12 impact areas
          </summary>
          <div className="bs-pres-calculus__expanded">
            <p className="bs-pres-calculus__formula-plain">
              <strong>Structural Weight:</strong>{' '}
              <code>Weighted Points = Score x Domain Weight x Legal Durability Multiplier</code>,
              normalized against each era&apos;s federal-statute baseline (clamped to -100..+100).{' '}
              <strong>Equal Weight:</strong> <code>round((Advances - Harms) / (2 x E) x 100)</code>.
            </p>

            <div className="bs-pres-eras-grid">
              {Object.values(INSTRUMENT_TIERS).map((tier) => (
                <div key={tier.tier} className="bs-pres-era-box">
                  <div className="bs-pres-era-box__top">
                    <strong>{tier.label}</strong>
                    <span>{tier.multiplier}x</span>
                  </div>
                  <p>{tier.description}</p>
                </div>
              ))}
            </div>

            <div className="bs-pres-eras-grid">
              {Object.values(PRESIDENTIAL_ERAS).map((era) => (
                <div key={era.id} className="bs-pres-era-box">
                  <div className="bs-pres-era-box__top">
                    <strong>{era.label}</strong>
                    <span>{era.applicableVectors.length} areas</span>
                  </div>
                  <p>
                    {era.spanLabel} · max ±{era.applicableVectors.length * 2} raw pts
                  </p>
                </div>
              ))}
            </div>

            <dl className="bs-pres-vec-defs">
              {IMPACT_VECTORS.map((v) => (
                <div key={v.key} className="bs-pres-vec-def">
                  <dt>
                    <FontAwesomeIcon
                      icon={IMPACT_VECTOR_ICONS[v.key]}
                      className="bs-ico bs-ico--copper"
                      aria-hidden="true"
                    />
                    <span>
                      {v.label} ({VECTOR_DOMAIN_WEIGHTS[v.key]}x)
                    </span>
                  </dt>
                  <dd>{v.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </details>
      </section>

      {/* Controls: View Switch (4 views), Weight Lens Switch, Sort, Search, and Area Filters */}
      <div className="bs-pres-controls">
        <div className="bs-pres-controls__top">
          <div className="bs-pres-view-switch" role="group" aria-label="View layout">
            <button
              type="button"
              onClick={() => setView('cards')}
              aria-pressed={view === 'cards'}
              className={`bs-pres-view-btn ${view === 'cards' ? 'bs-pres-view-btn--active' : ''}`}
            >
              <FontAwesomeIcon icon={faGrip} className="bs-ico" aria-hidden="true" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              aria-pressed={view === 'list'}
              className={`bs-pres-view-btn ${view === 'list' ? 'bs-pres-view-btn--active' : ''}`}
            >
              <FontAwesomeIcon icon={faList} className="bs-ico" aria-hidden="true" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setView('plot')}
              aria-pressed={view === 'plot'}
              className={`bs-pres-view-btn ${view === 'plot' ? 'bs-pres-view-btn--active' : ''}`}
            >
              <FontAwesomeIcon icon={faChartColumn} className="bs-ico" aria-hidden="true" />
              <span>Plot</span>
            </button>
            <button
              type="button"
              onClick={() => setView('matrix')}
              aria-pressed={view === 'matrix'}
              className={`bs-pres-view-btn ${view === 'matrix' ? 'bs-pres-view-btn--active' : ''}`}
            >
              <FontAwesomeIcon icon={faTableCells} className="bs-ico" aria-hidden="true" />
              <span>Matrix</span>
            </button>
            <button
              type="button"
              onClick={() => setView('funding')}
              aria-pressed={view === 'funding'}
              className={`bs-pres-view-btn ${view === 'funding' ? 'bs-pres-view-btn--active' : ''}`}
            >
              <FontAwesomeIcon icon={faLandmark} className="bs-ico" aria-hidden="true" />
              <span>Funding</span>
            </button>
            <button
              type="button"
              onClick={() => setView('relief')}
              aria-pressed={view === 'relief'}
              className={`bs-pres-view-btn ${view === 'relief' ? 'bs-pres-view-btn--active' : ''}`}
            >
              <FontAwesomeIcon icon={faCube} className="bs-ico" aria-hidden="true" />
              <span>Relief</span>
            </button>
          </div>

          <div className="bs-pres-view-switch" role="group" aria-label="Scoring weight lens">
            <button
              type="button"
              onClick={() => setLens('structural')}
              aria-pressed={lens === 'structural'}
              className={`bs-pres-view-btn ${lens === 'structural' ? 'bs-pres-view-btn--active' : ''}`}
              title="Weights constitutional and landmark statutes above reversible executive orders"
            >
              <FontAwesomeIcon icon={faSliders} className="bs-ico" aria-hidden="true" />
              <span>Structural</span>
            </button>
            <button
              type="button"
              onClick={() => setLens('equal')}
              aria-pressed={lens === 'equal'}
              className={`bs-pres-view-btn ${lens === 'equal' ? 'bs-pres-view-btn--active' : ''}`}
              title="Unweighted raw -2 to +2 points across applicable era areas"
            >
              <span>Equal weight</span>
            </button>
          </div>

          <div className="bs-pres-controls__group">
            <label htmlFor="pres-sort-select" className="bs-pres-control-label">
              Sort
            </label>
            <select
              id="pres-sort-select"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortMode)}
              className="bs-pres-select"
            >
              <option value="newest">Most recent to oldest</option>
              <option value="oldest">Oldest to most recent</option>
              <option value="highest_index">Highest net score</option>
              <option value="lowest_index">Lowest net score</option>
              <option value="most_harms">Most documented harms</option>
            </select>
          </div>

          <label className="bs-pres-search-wrap">
            <span className="ds-visually-hidden">
              Search presidents by name, year, or documented act
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search president, year, law, or act..."
              className="bs-pres-search"
            />
          </label>

          <p className="bs-pres-count" aria-live="polite">
            <strong>{visible.length}</strong> of {items.length} presidents
          </p>
        </div>

        <div
          className="bs-pres-vector-bar"
          role="group"
          aria-label="Filter presidents by impact area"
        >
          <button
            type="button"
            onClick={() => setFilter('all')}
            aria-pressed={filter === 'all'}
            className={`bs-pres-chip ${filter === 'all' ? 'bs-pres-chip--active' : ''}`}
          >
            All ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter(filter === 'enslaved_any' ? 'all' : 'enslaved_any')}
            aria-pressed={filter === 'enslaved_any'}
            className={`bs-pres-chip bs-pres-chip--mahogany ${filter === 'enslaved_any' ? 'bs-pres-chip--active' : ''}`}
          >
            <FontAwesomeIcon icon={faUserLock} className="bs-ico" aria-hidden="true" />
            <span>Enslaved people ({enslavedTotal})</span>
          </button>
          {IMPACT_VECTORS.map((vec) => {
            const count = items.filter(
              ({ scorecard }) => typeof scorecard?.cellsByKey[vec.key]?.state === 'number',
            ).length;
            const active = filter === vec.key;
            return (
              <button
                key={vec.key}
                type="button"
                onClick={() => setFilter(active ? 'all' : vec.key)}
                aria-pressed={active}
                className={`bs-pres-chip ${active ? 'bs-pres-chip--active' : ''}`}
                title={vec.description}
              >
                <FontAwesomeIcon
                  icon={IMPACT_VECTOR_ICONS[vec.key]}
                  className="bs-ico"
                  aria-hidden="true"
                />
                <span>
                  {vec.shortLabel} ({count})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Results: Empty, Plot, Matrix, List, or Cards (all open the non-shifting Inspector Drawer) */}
      {view === 'relief' ? (
        <PresidentsReliefExhibit onInspect={(slug) => openInspector(slug, null)} />
      ) : view === 'funding' ? (
        <PresidentsFundingLedger />
      ) : visible.length === 0 ? (
        <p className="bs-prose">No presidents match this filter or search query.</p>
      ) : view === 'plot' ? (
        <PresidentsVisualPlot
          items={visible}
          lens={lens}
          selectedSlug={inspectedSlug}
          onSelect={(slug) => openInspector(slug, null)}
        />
      ) : view === 'matrix' ? (
        <div
          className="bs-pres-matrix-table-wrap"
          role="region"
          aria-label="Presidential 12-area comparison matrix"
        >
          <table className="bs-pres-matrix-table">
            <thead>
              <tr>
                <th scope="col" className="bs-pres-matrix-table__sticky">
                  President
                </th>
                <th scope="col">Score</th>
                {IMPACT_VECTORS.map((v) => (
                  <th
                    key={v.key}
                    scope="col"
                    title={`${v.label} (${VECTOR_DOMAIN_WEIGHTS[v.key]}x)`}
                  >
                    {v.shortLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map(({ entry, scorecard }) => {
                const score = scorecard ? selectScoreView(scorecard, lens) : undefined;
                const isSelected = inspectedSlug === entry.slug;
                return (
                  <tr
                    key={entry.slug}
                    className={isSelected ? 'bs-pres-matrix-table__row--selected' : undefined}
                  >
                    <th scope="row" className="bs-pres-matrix-table__sticky">
                      <button
                        type="button"
                        onClick={() => openInspector(entry.slug, null)}
                        className="bs-pres-matrix-table__name-btn"
                      >
                        <strong>{entry.title}</strong>
                        <span>{entry.eraLabel}</span>
                      </button>
                    </th>
                    <td className="bs-pres-matrix-table__score">
                      {score ? (
                        <span className={`bs-pres-score-num--${score.bandTone}`}>
                          <strong>{formatSignedScore(score.netIndex)}</strong>
                        </span>
                      ) : (
                        'n/a'
                      )}
                    </td>
                    {IMPACT_VECTORS.map((v) => {
                      const cell = scorecard?.cellsByKey[v.key];
                      if (!cell) return <td key={v.key}>n/a</td>;
                      const glyph =
                        cell.state === 'not_applicable' ? 'n/a' : SCORE_SHORT[cell.state];
                      const hasAct = Boolean(cell.assessment);
                      return (
                        <td key={v.key}>
                          {hasAct ? (
                            <button
                              type="button"
                              onClick={() => openInspector(entry.slug, v.key)}
                              className={`bs-pres-matrix-cell-btn ${stateCssClass(cell.state)}`}
                              title={`${cell.label} (${glyph}): ${cell.assessment!.act} (${cell.assessment!.year})`}
                            >
                              {glyph}
                            </button>
                          ) : (
                            <span
                              className={`bs-pres-matrix-cell-btn bs-pres-matrix-cell-btn--static ${stateCssClass(cell.state)}`}
                              title={stateAccessibleLabel(cell.label, cell.state)}
                            >
                              {glyph}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : view === 'list' ? (
        <div className="bs-pres-list" role="list" aria-label="Presidents list">
          {visible.map(({ entry, scorecard }) => {
            const isSelected = inspectedSlug === entry.slug;
            const score = scorecard ? selectScoreView(scorecard, lens) : undefined;
            const isInOfficeEnslaver = scorecard?.enslavementFlag === 'enslaved_in_office';
            const isPriorEnslaver = scorecard?.enslavementFlag === 'enslaved_before_office';
            const scoredCount = scorecard?.documentedCount ?? 0;

            return (
              <article
                key={entry.slug}
                id={`president-${entry.slug}`}
                role="listitem"
                className={`bs-pres-row ${isSelected ? 'bs-pres-row--selected' : ''}`}
              >
                <div className="bs-pres-row__main">
                  <Link
                    href={entry.href}
                    prefetch={false}
                    className="bs-pres-row__portrait"
                    aria-label={`Read full record for ${entry.title}`}
                  >
                    {entry.portraitUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element -- external archival image; avoids Vercel Image Optimization spend */
                      <img
                        src={entry.portraitUrl}
                        alt={entry.portraitAlt || entry.title}
                        loading="lazy"
                      />
                    ) : (
                      <span className="bs-pres-card__numeral">
                        {String(entry.position).padStart(2, '0')}
                      </span>
                    )}
                  </Link>

                  <div className="bs-pres-row__identity">
                    <div className="bs-pres-row__title-line">
                      <h2 className="bs-pres-row__name">
                        <Link
                          href={entry.href}
                          prefetch={false}
                          className="bs-pres-card__name-link"
                        >
                          {entry.title}
                        </Link>
                      </h2>
                      <span className="bs-pres-row__term">
                        {entry.positionLabel || `#${entry.position}`} · {entry.eraLabel}
                      </span>
                      {isInOfficeEnslaver || isPriorEnslaver ? (
                        <span
                          className={`bs-pres-row__enslave ${
                            isInOfficeEnslaver
                              ? 'bs-pres-row__enslave--office'
                              : 'bs-pres-row__enslave--prior'
                          }`}
                        >
                          <FontAwesomeIcon
                            icon={faUserLock}
                            className="bs-ico"
                            aria-hidden="true"
                          />
                          <span>
                            {isInOfficeEnslaver ? 'Enslaved in office' : 'Enslaved before office'}
                          </span>
                        </span>
                      ) : null}
                    </div>

                    {scorecard ? (
                      <div
                        className="bs-pres-row__ribbon"
                        aria-label={`12 impact areas for ${entry.title}`}
                      >
                        {scorecard.cells.map((cell) => {
                          const isNumeric = typeof cell.state === 'number';
                          return (
                            <button
                              key={cell.vector}
                              type="button"
                              disabled={!cell.assessment}
                              onClick={() => openInspector(entry.slug, cell.vector)}
                              className={`bs-pres-ribbon-pip ${stateCssClass(cell.state)} ${
                                filter === cell.vector ? 'bs-vec-cell--selected' : ''
                              }`}
                              title={
                                cell.assessment
                                  ? `${cell.label} (${SCORE_SHORT[cell.state]}): ${cell.assessment.act} (${cell.assessment.year})`
                                  : stateAccessibleLabel(cell.label, cell.state)
                              }
                            >
                              <FontAwesomeIcon
                                icon={IMPACT_VECTOR_ICONS[cell.vector]}
                                className="bs-vec-cell__ico"
                                aria-hidden="true"
                              />
                              {isNumeric ? (
                                <span className="bs-pres-ribbon-pip__val">
                                  {SCORE_SHORT[cell.state]}
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>

                  {score ? (
                    <div className="bs-pres-row__score">
                      <span
                        className={`bs-pres-row__score-num bs-pres-score-num--${score.bandTone}`}
                      >
                        {formatSignedScore(score.netIndex)}
                      </span>
                      <span className="bs-pres-row__score-split">
                        <span className="bs-pres-split-adv">+{score.advances}</span>
                        {' / '}
                        <span className="bs-pres-split-harm">-{score.harms}</span>
                      </span>
                      <ScoreBalanceBar score={score} />
                    </div>
                  ) : null}

                  <div className="bs-pres-row__actions">
                    {scorecard ? (
                      <button
                        type="button"
                        onClick={() => openInspector(entry.slug, null)}
                        aria-haspopup="dialog"
                        aria-expanded={isSelected}
                        className={`bs-pres-card__toggle ${isSelected ? 'bs-pres-card__toggle--active' : ''}`}
                      >
                        <span>Evidence ({scoredCount})</span>
                      </button>
                    ) : null}
                    <Link href={entry.href} prefetch={false} className="bs-pres-card__dossier-link">
                      <span>Record</span>
                      <FontAwesomeIcon icon={faArrowRight} className="bs-ico" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="bs-pres-grid">
          {visible.map(({ entry, scorecard }) => {
            const isSelected = inspectedSlug === entry.slug;
            const score = scorecard ? selectScoreView(scorecard, lens) : undefined;
            const isInOfficeEnslaver = scorecard?.enslavementFlag === 'enslaved_in_office';
            const isPriorEnslaver = scorecard?.enslavementFlag === 'enslaved_before_office';
            const scoredCount = scorecard?.documentedCount ?? 0;

            return (
              <article
                key={entry.slug}
                id={`president-${entry.slug}`}
                className={`bs-pres-card ${isSelected ? 'bs-pres-card--selected' : ''}`}
              >
                <div className="bs-pres-card__head">
                  <div className="bs-pres-card__identity">
                    <Link
                      href={entry.href}
                      prefetch={false}
                      className="bs-pres-card__portrait"
                      aria-label={`Read full record for ${entry.title}`}
                    >
                      {entry.portraitUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element -- external archival image; avoids Vercel Image Optimization spend */
                        <img
                          src={entry.portraitUrl}
                          alt={entry.portraitAlt || entry.title}
                          loading="lazy"
                        />
                      ) : (
                        <span className="bs-pres-card__numeral">
                          {String(entry.position).padStart(2, '0')}
                        </span>
                      )}
                    </Link>

                    <div className="bs-pres-card__meta">
                      <div className="bs-pres-card__kicker">
                        <span>{entry.positionLabel || `#${entry.position}`}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.eraLabel}</span>
                      </div>
                      <h2 className="bs-pres-card__name">
                        <Link
                          href={entry.href}
                          prefetch={false}
                          className="bs-pres-card__name-link"
                        >
                          {entry.title}
                        </Link>
                      </h2>
                      {scorecard ? (
                        <p className="bs-pres-card__era-line">
                          {scorecard.era.label} · {scorecard.documentedCount} of{' '}
                          {scorecard.eraApplicableCount} areas documented
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {score ? (
                    <div
                      className={`bs-pres-score-plate bs-pres-score-plate--${score.bandTone}`}
                      aria-label={`${lens === 'structural' ? 'Structural' : 'Equal-weight'} score ${formatSignedScore(score.netIndex)}: plus ${score.advances} advances, minus ${score.harms} harms`}
                    >
                      <span className="bs-pres-score-plate__eyebrow">
                        {lens === 'structural' ? 'Structural' : 'Equal weight'}
                      </span>
                      <span className="bs-pres-score-plate__value">
                        {formatSignedScore(score.netIndex)}
                      </span>
                      <ScoreBalanceBar score={score} />
                      <span className="bs-pres-score-plate__split">
                        <span className="bs-pres-split-adv">+{score.advances} adv</span>
                        <span aria-hidden="true">·</span>
                        <span className="bs-pres-split-harm">-{score.harms} harm</span>
                      </span>
                    </div>
                  ) : null}
                </div>

                {isInOfficeEnslaver || isPriorEnslaver ? (
                  <div
                    className={`bs-pres-enslave-flag ${
                      isInOfficeEnslaver
                        ? 'bs-pres-enslave-flag--office'
                        : 'bs-pres-enslave-flag--prior'
                    }`}
                  >
                    <FontAwesomeIcon icon={faUserLock} className="bs-ico" aria-hidden="true" />
                    <span>
                      <strong>
                        {isInOfficeEnslaver
                          ? 'Enslaved people while in office'
                          : 'Enslaved people prior to office'}
                      </strong>
                      {' · '}
                      Recorded outside score arithmetic
                    </span>
                  </div>
                ) : null}

                <div className="bs-pres-card__body">
                  <p className="bs-pres-card__summary">{entry.summary}</p>
                </div>

                {scorecard ? (
                  <div className="bs-pres-matrix-wrap">
                    <div
                      className="bs-pres-matrix"
                      role="list"
                      aria-label={`12 impact areas for ${entry.title}`}
                    >
                      {scorecard.cells.map((cell) => {
                        const isHighlighted = filter === cell.vector;
                        const glyph =
                          cell.state === 'not_applicable' ? 'n/a' : SCORE_SHORT[cell.state];
                        const hasAct = Boolean(cell.assessment);
                        return hasAct ? (
                          <button
                            key={cell.vector}
                            type="button"
                            role="listitem"
                            onClick={() => openInspector(entry.slug, cell.vector)}
                            className={`bs-vec-cell bs-vec-cell--btn ${stateCssClass(cell.state)} ${
                              isHighlighted ? 'bs-vec-cell--selected' : ''
                            }`}
                            title={`${cell.label} (${glyph}): ${cell.assessment!.act} (${cell.assessment!.year})`}
                            aria-label={`${stateAccessibleLabel(cell.label, cell.state)}. Open evidence.`}
                          >
                            <span className="bs-vec-cell__top">
                              <FontAwesomeIcon
                                icon={IMPACT_VECTOR_ICONS[cell.vector]}
                                className="bs-vec-cell__ico"
                                aria-hidden="true"
                              />
                              <span className="bs-vec-cell__score">{glyph}</span>
                            </span>
                            <span className="bs-vec-cell__label">{cell.shortLabel}</span>
                          </button>
                        ) : (
                          <div
                            key={cell.vector}
                            role="listitem"
                            className={`bs-vec-cell ${stateCssClass(cell.state)} ${
                              isHighlighted ? 'bs-vec-cell--selected' : ''
                            }`}
                            title={stateAccessibleLabel(cell.label, cell.state)}
                            aria-label={stateAccessibleLabel(cell.label, cell.state)}
                          >
                            <span className="bs-vec-cell__top">
                              <FontAwesomeIcon
                                icon={IMPACT_VECTOR_ICONS[cell.vector]}
                                className="bs-vec-cell__ico"
                                aria-hidden="true"
                              />
                              <span className="bs-vec-cell__score">{glyph}</span>
                            </span>
                            <span className="bs-vec-cell__label">{cell.shortLabel}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                <div className="bs-pres-card__foot">
                  {scorecard ? (
                    <button
                      type="button"
                      onClick={() => openInspector(entry.slug, null)}
                      aria-haspopup="dialog"
                      aria-expanded={isSelected}
                      className={`bs-pres-card__toggle ${isSelected ? 'bs-pres-card__toggle--active' : ''}`}
                    >
                      <span>Inspect evidence ({scoredCount})</span>
                    </button>
                  ) : (
                    <span />
                  )}

                  <Link href={entry.href} prefetch={false} className="bs-pres-card__dossier-link">
                    <span>Full record ({entry.referenceCount} sources)</span>
                    <FontAwesomeIcon icon={faArrowRight} className="bs-ico" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Non-Shifting Fixed Slide-Over Evidence Inspector Drawer */}
      {inspectedItem && inspectedItem.scorecard ? (
        <PresidentInspectorDrawer
          entry={inspectedItem.entry}
          scorecard={inspectedItem.scorecard}
          lens={lens}
          onLensChange={setLens}
          focusVector={focusVector}
          onClose={() => {
            setInspectedSlug(null);
            setFocusVector(null);
          }}
          hasPrev={inspectedIndex > 0}
          hasNext={inspectedIndex >= 0 && inspectedIndex < visible.length - 1}
          onPrev={() => {
            if (inspectedIndex > 0) {
              const prev = visible[inspectedIndex - 1];
              if (prev) openInspector(prev.entry.slug, null);
            }
          }}
          onNext={() => {
            if (inspectedIndex >= 0 && inspectedIndex < visible.length - 1) {
              const next = visible[inspectedIndex + 1];
              if (next) openInspector(next.entry.slug, null);
            }
          }}
        />
      ) : null}
    </div>
  );
}
