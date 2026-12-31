'use client';

/**
 * Archival Folio Presidential Index for `/presidents`.
 *
 * - Clean, hairline-ruled Index ledger by default so readers scan 6+ presidents at a glance
 *   instead of wading through 12-tile dashboard bricks.
 * - Five distinct views: Index, Timeline (SVG Plot), Matrix (12-area table), Funding, Relief.
 * - Methodology and scoring rubric stay tucked behind a 1-click disclosure so the presidents
 *   start immediately above the fold.
 * - Non-shifting slide-over Evidence Inspector Drawer opens on row or chart inspection.
 */
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faCalculator,
  faChartColumn,
  faChevronDown,
  faChevronUp,
  faLandmark,
  faList,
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

export type PresidentViewMode = 'index' | 'plot' | 'matrix' | 'funding';
type ViewMode = PresidentViewMode;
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

function microSegmentClass(state: VectorScoreState): string {
  if (state === 2) return 'bs-pres-micro__seg--pos2';
  if (state === 1) return 'bs-pres-micro__seg--pos1';
  if (state === 0) return 'bs-pres-micro__seg--mixed';
  if (state === -1) return 'bs-pres-micro__seg--neg1';
  if (state === -2) return 'bs-pres-micro__seg--neg2';
  if (state === 'not_applicable') return 'bs-pres-micro__seg--na';
  return 'bs-pres-micro__seg--empty';
}

function stateAccessibleLabel(label: string, state: VectorScoreState): string {
  if (state === 'not_applicable') return `${label}: Not applicable in this era`;
  if (state === 'no_documented_action') return `${label}: No major documented act`;
  return `${label}: ${SCORE_LABELS[state]}`;
}

function compactOrdinal(entry: PresidentialContextEntry): string {
  const raw = entry.positionLabel?.trim();
  if (!raw) return `#${entry.position}`;
  return raw.replace(/\s+president$/i, '');
}

function summarizeRecord(scorecard: PresidentialScoreBreakdown): string {
  let adv = 0;
  let harm = 0;
  let mixed = 0;
  for (const cell of scorecard.cells) {
    if (typeof cell.state !== 'number') continue;
    if (cell.state > 0) adv += 1;
    else if (cell.state < 0) harm += 1;
    else mixed += 1;
  }
  const parts: string[] = [];
  if (adv > 0) parts.push(`${adv} ${adv === 1 ? 'advance' : 'advances'}`);
  if (harm > 0) parts.push(`${harm} ${harm === 1 ? 'harm' : 'harms'}`);
  if (mixed > 0) parts.push(`${mixed} mixed`);
  const summary = parts.length > 0 ? parts.join(', ') : 'No major documented acts';
  return `${scorecard.documentedCount}/${scorecard.eraApplicableCount} areas · ${summary}`;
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

export function PresidentsGallery({
  items,
  initialView = 'index',
}: {
  readonly items: readonly PresidentGalleryItem[];
  readonly initialView?: ViewMode;
}) {
  const [view, setView] = useState<ViewMode>(initialView);
  const [lens, setLens] = useState<ScoringLens>('structural');
  const [sort, setSort] = useState<SortMode>('newest');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');
  const [methodOpen, setMethodOpen] = useState(false);
  const [inspectedSlug, setInspectedSlug] = useState<string | null>(null);
  const [focusVector, setFocusVector] = useState<ImpactVectorKey | null>(null);
  const [tableSlug, setTableSlug] = useState<string | null>(null);

  const openInspector = (slug: string, vector: ImpactVectorKey | null = null) => {
    setInspectedSlug(slug);
    setFocusVector(vector);
    setTableSlug(slug);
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

  const vectorCounts = useMemo(() => {
    const counts: Partial<Record<ImpactVectorKey, number>> = {};
    for (const vec of IMPACT_VECTORS) {
      counts[vec.key] = items.filter(
        ({ scorecard }) => typeof scorecard?.cellsByKey[vec.key]?.state === 'number',
      ).length;
    }
    return counts;
  }, [items]);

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

  const hasActiveFilters = filter !== 'all' || query.trim().length > 0 || sort !== 'newest';
  const activeVectorFilter: ImpactVectorKey | null =
    filter !== 'all' && filter !== 'enslaved_any' ? filter : null;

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

  const showFilterBar = view === 'index' || view === 'plot' || view === 'matrix';
  const showLensToggle = showFilterBar;

  return (
    <div className="bs-pres-shell">
      {/* Compact Top Bar: View Navigation + Weight Lens + Method Disclosure */}
      <div className="bs-pres-toolbar">
        <div className="bs-pres-toolbar__primary">
          <div className="bs-pres-view-switch" role="group" aria-label="View layout">
            <button
              type="button"
              onClick={() => setView('index')}
              aria-pressed={view === 'index'}
              className={`bs-pres-view-btn ${view === 'index' ? 'bs-pres-view-btn--active' : ''}`}
            >
              <FontAwesomeIcon icon={faList} className="bs-ico" aria-hidden="true" />
              <span>Index</span>
            </button>
            <button
              type="button"
              onClick={() => setView('plot')}
              aria-pressed={view === 'plot'}
              className={`bs-pres-view-btn ${view === 'plot' ? 'bs-pres-view-btn--active' : ''}`}
            >
              <FontAwesomeIcon icon={faChartColumn} className="bs-ico" aria-hidden="true" />
              <span>Advances vs. Harms</span>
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
          </div>

          <div className="bs-pres-toolbar__right">
            {showLensToggle ? (
              <div className="bs-pres-view-switch" role="group" aria-label="Scoring weight lens">
                <button
                  type="button"
                  onClick={() => setLens('structural')}
                  aria-pressed={lens === 'structural'}
                  className={`bs-pres-view-btn ${lens === 'structural' ? 'bs-pres-view-btn--active' : ''}`}
                  title="Weights constitutional and landmark statutes above reversible executive orders"
                >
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
            ) : null}

            <button
              type="button"
              onClick={() => setMethodOpen((prev) => !prev)}
              aria-expanded={methodOpen}
              aria-controls="pres-method-panel"
              className={`bs-pres-method-btn ${methodOpen ? 'bs-pres-method-btn--open' : ''}`}
            >
              <FontAwesomeIcon icon={faCalculator} className="bs-ico" aria-hidden="true" />
              <span>Method</span>
              <FontAwesomeIcon
                icon={methodOpen ? faChevronUp : faChevronDown}
                className="bs-ico"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* Always-visible P-02 non-causal rubric framing (never hidden behind Method toggle) */}
        <p className="bs-pstory__rubric-note" role="note">
          <strong className="bs-pstory__rubric-label">
            Documented-action rubric (not measured causal effect).
          </strong>{' '}
          Scores weigh documented official acts by legal durability across 12 areas, not measured
          population-level causal outcomes.
        </p>

        {/* Collapsible Scoring Methodology Panel (closed by default so presidents lead above the fold) */}
        {methodOpen ? (
          <section
            id="pres-method-panel"
            className="bs-pres-method-panel"
            aria-label="Scoring methodology and scale"
          >
            <p className="bs-pres-calculus__copy">
              Each president is evaluated across up to <strong>12 documented impact areas</strong>.
              The <strong>Structural</strong> lens weights constitutional amendments and landmark
              statutes (2.0x) and core rights domains (1.5x to 1.6x) higher than reversible
              executive orders (0.75x) or rhetoric (0.4x). Switch to <strong>Equal weight</strong>{' '}
              anytime for raw -2 to +2 points. Personal enslavement is always flagged outside score
              arithmetic.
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

            <div className="bs-pres-calculus__expanded">
              <p className="bs-pres-calculus__formula-plain">
                <strong>Structural:</strong>{' '}
                <code>Weighted Points = Score x Domain Weight x Legal Durability Multiplier</code>,
                normalized against each era&apos;s baseline (-100 to +100).{' '}
                <strong>Equal weight:</strong>{' '}
                <code>round((Advances - Harms) / (2 x E) x 100)</code>.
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
          </section>
        ) : null}

        {/* Single-Row Search, Area Filter, Sort, and Count */}
        {showFilterBar ? (
          <div className="bs-pres-toolbar__filters">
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

            <div className="bs-pres-controls__group">
              <label htmlFor="pres-area-select" className="bs-pres-control-label">
                Area
              </label>
              <select
                id="pres-area-select"
                value={filter}
                onChange={(e) => setFilter(e.target.value as FilterMode)}
                className="bs-pres-select"
              >
                <option value="all">All areas ({items.length})</option>
                <option value="enslaved_any">Enslaved people ({enslavedTotal})</option>
                {IMPACT_VECTORS.map((vec) => (
                  <option key={vec.key} value={vec.key}>
                    {vec.label} ({vectorCounts[vec.key] ?? 0})
                  </option>
                ))}
              </select>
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
                <option value="newest">Most recent first</option>
                <option value="oldest">Oldest first</option>
                <option value="highest_index">Highest score</option>
                <option value="lowest_index">Lowest score</option>
                <option value="most_harms">Most harms</option>
              </select>
            </div>

            <div className="bs-pres-count-group">
              <p className="bs-pres-count" aria-live="polite">
                <strong>{visible.length}</strong> of {items.length}
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setFilter('all');
                    setQuery('');
                    setSort('newest');
                  }}
                  className="bs-pres-reset-btn"
                >
                  Reset
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* Active View */}
      {view === 'funding' ? (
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
                    <span className="bs-pres-matrix-th-inner">
                      <FontAwesomeIcon
                        icon={IMPACT_VECTOR_ICONS[v.key]}
                        className="bs-pres-matrix-th-ico"
                        aria-hidden="true"
                      />
                      <span>{v.shortLabel}</span>
                    </span>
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
      ) : (
        <div className="bs-pres-unified">
          <PresidentsReliefExhibit
            items={items}
            lens={lens}
            focusedSlug={tableSlug}
            selectedDomain={activeVectorFilter}
            onSelectDomain={(vec) => setFilter(vec ?? 'all')}
            compact
            onInspect={(slug, vec) => openInspector(slug, vec ?? null)}
          />
          <div className="bs-pres-ledger" role="list" aria-label="Presidents index">
            {visible.map(({ entry, scorecard }) => {
              const isSelected = inspectedSlug === entry.slug;
              const score = scorecard ? selectScoreView(scorecard, lens) : undefined;
              const isInOfficeEnslaver = scorecard?.enslavementFlag === 'enslaved_in_office';
              const isPriorEnslaver = scorecard?.enslavementFlag === 'enslaved_before_office';
              const focusedCell = activeVectorFilter
                ? scorecard?.cellsByKey[activeVectorFilter]
                : undefined;

              return (
                <article
                  key={entry.slug}
                  id={`president-${entry.slug}`}
                  role="listitem"
                  className={`bs-pres-ledger__row ${isSelected ? 'bs-pres-ledger__row--selected' : ''}`}
                >
                  <div className="bs-pres-ledger__main">
                    <Link
                      href={entry.href}
                      prefetch={false}
                      className="bs-pres-ledger__portrait"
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
                        <span className="bs-pres-ledger__numeral">
                          {String(entry.position).padStart(2, '0')}
                        </span>
                      )}
                    </Link>

                    <div className="bs-pres-ledger__identity">
                      <div className="bs-pres-ledger__top-line">
                        <h2 className="bs-pres-ledger__name">
                          <Link
                            href={entry.href}
                            prefetch={false}
                            className="bs-pres-card__name-link"
                          >
                            {entry.title}
                          </Link>
                        </h2>
                        <span className="bs-pres-ledger__term">
                          {compactOrdinal(entry)} · {entry.eraLabel}
                        </span>
                        {isInOfficeEnslaver || isPriorEnslaver ? (
                          <span
                            className={`bs-pres-row__enslave ${
                              isInOfficeEnslaver
                                ? 'bs-pres-row__enslave--office'
                                : 'bs-pres-row__enslave--prior'
                            }`}
                            title={
                              isInOfficeEnslaver
                                ? 'Enslaved people while in office (noted outside score)'
                                : 'Enslaved people before office (noted outside score)'
                            }
                          >
                            <FontAwesomeIcon
                              icon={faUserLock}
                              className="bs-ico"
                              aria-hidden="true"
                            />
                            <span className="ds-visually-hidden">
                              {isInOfficeEnslaver
                                ? 'Enslaved people while in office (outside score)'
                                : 'Enslaved people before office (outside score)'}
                            </span>
                          </span>
                        ) : null}
                      </div>

                      {scorecard ? (
                        <div className="bs-pres-ledger__sub-line">
                          <div className="bs-pres-micro" aria-hidden="true">
                            {scorecard.cells.map((cell) => (
                              <span
                                key={cell.vector}
                                className={`bs-pres-micro__seg ${microSegmentClass(cell.state)} ${
                                  activeVectorFilter === cell.vector
                                    ? 'bs-pres-micro__seg--focus'
                                    : ''
                                }`}
                              />
                            ))}
                          </div>
                          <span className="bs-pres-ledger__summary">
                            {summarizeRecord(scorecard)}
                          </span>
                        </div>
                      ) : null}

                      {focusedCell?.assessment ? (
                        <p className="bs-pres-ledger__match">
                          <span
                            className={`bs-pres-ledger__match-pill ${stateCssClass(focusedCell.state)}`}
                          >
                            {focusedCell.shortLabel} {SCORE_SHORT[focusedCell.state]}
                          </span>
                          <span>
                            <strong>{focusedCell.assessment.act}</strong> (
                            {focusedCell.assessment.year})
                          </span>
                        </p>
                      ) : null}
                    </div>

                    {score ? (
                      <div
                        className="bs-pres-ledger__score"
                        aria-label={`${lens === 'structural' ? 'Structural' : 'Equal-weight'} score ${formatSignedScore(score.netIndex)}, plus ${score.advances} advances, minus ${score.harms} harms`}
                      >
                        <span
                          className={`bs-pres-ledger__score-num bs-pres-score-num--${score.bandTone}`}
                        >
                          {formatSignedScore(score.netIndex)}
                        </span>
                        <span className="bs-pres-ledger__score-split">
                          <span className="bs-pres-split-adv">+{score.advances}</span>
                          {' / '}
                          <span className="bs-pres-split-harm">-{score.harms}</span>
                        </span>
                        <ScoreBalanceBar score={score} />
                      </div>
                    ) : null}

                    <div className="bs-pres-ledger__actions">
                      {scorecard ? (
                        <button
                          type="button"
                          onClick={() => openInspector(entry.slug, activeVectorFilter)}
                          aria-haspopup="dialog"
                          aria-expanded={isSelected}
                          className={`bs-pres-ledger__inspect ${isSelected ? 'bs-pres-ledger__inspect--active' : ''}`}
                        >
                          Inspect
                        </button>
                      ) : null}
                      <Link
                        href={entry.href}
                        prefetch={false}
                        className="bs-pres-ledger__profile"
                        aria-label={`Open full profile for ${entry.title}`}
                      >
                        <span>Profile</span>
                        <FontAwesomeIcon
                          icon={faArrowRight}
                          className="bs-ico"
                          aria-hidden="true"
                        />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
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
