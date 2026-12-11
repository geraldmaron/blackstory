'use client';

/**
 * Refined Editorial Presidential Index for `/presidents`.
 *
 * - Default order: most recent to oldest (Donald Trump 45th & 47th first, Joe Biden 46th second,
 *   down to George Washington 1st).
 * - Supports both refined Cards view and scannable List view (`[ Cards | List ]`).
 * - Calm, warm editorial visual language (subtle radii, hairline dividers, proportional
 *   Advances/Harms balance bar, whisper-quiet area pills with high-contrast signed glyphs).
 * - Transparent, un-cancelled score decomposition + non-cancellable enslavement marker +
 *   expandable sourced calculus & direct primary links on every president.
 */
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faArrowUpRightFromSquare,
  faCalculator,
  faChevronDown,
  faChevronUp,
  faGrip,
  faList,
  faUserLock,
} from '@fortawesome/free-solid-svg-icons';
import type { PresidentialContextEntry } from '../../../lib/presidents/presidential-context';
import {
  IMPACT_VECTORS,
  PRESIDENTIAL_ERAS,
  SCORE_LABELS,
  SCORE_SHORT,
  extractLatestTermStart,
  formatSignedScore,
  type ImpactVectorKey,
  type PresidentialScoreBreakdown,
  type VectorScoreState,
} from '../../../lib/presidents/presidential-scoring';
import { IMPACT_VECTOR_ICONS } from '../../../components/presidents/vector-icons';

void React;

export type PresidentGalleryItem = {
  readonly entry: PresidentialContextEntry;
  readonly scorecard?: PresidentialScoreBreakdown | undefined;
};

type ViewMode = 'cards' | 'list';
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

function ScoreBalanceBar({ scorecard }: { readonly scorecard: PresidentialScoreBreakdown }) {
  const maxPts = Math.max(scorecard.maxPoints, 1);
  const advPct = Math.min(100, Math.round((scorecard.advances / maxPts) * 100));
  const harmPct = Math.min(100, Math.round((scorecard.harms / maxPts) * 100));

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

function InlineCalculusDrawer({
  title,
  scorecard,
}: {
  readonly title: string;
  readonly scorecard: PresidentialScoreBreakdown;
}) {
  const scoredCells = scorecard.cells.filter((c) => typeof c.state === 'number' && c.assessment);

  return (
    <div className="bs-pres-drawer" aria-label={`Score breakdown for ${title}`}>
      <div className="bs-pres-drawer__summary-row">
        <span className="bs-pres-drawer__math">
          <strong>How this score is calculated:</strong> +{scorecard.advances} advance points minus{' '}
          {scorecard.harms} harm points across {scorecard.eraApplicableCount} era areas (max ±
          {scorecard.maxPoints}) = <strong>{formatSignedScore(scorecard.netIndex)}</strong>
        </span>
      </div>

      <ul className="bs-pres-drawer__list">
        {scoredCells.map((cell) => {
          const a = cell.assessment!;
          return (
            <li key={cell.vector} className="bs-pres-drawer__item">
              <div className="bs-pres-drawer__item-head">
                <span className="bs-pres-drawer__vec">
                  <FontAwesomeIcon
                    icon={IMPACT_VECTOR_ICONS[cell.vector]}
                    className="bs-ico bs-ico--copper"
                    aria-hidden="true"
                  />
                  <strong>{cell.label}</strong>
                </span>
                <span className={`bs-vec-badge ${stateCssClass(cell.state)}`}>
                  {SCORE_LABELS[a.score]}
                </span>
              </div>
              <p className="bs-pres-drawer__act">
                <strong>{a.act}</strong> · {a.year} · {a.role}
              </p>
              <p className="bs-pres-drawer__note">{a.note}</p>
              <a
                href={a.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bs-pres-drawer__src"
              >
                <span>{a.sourceLabel}</span>
                <FontAwesomeIcon
                  icon={faArrowUpRightFromSquare}
                  className="bs-ico"
                  aria-hidden="true"
                />
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function PresidentsGallery({ items }: { readonly items: readonly PresidentGalleryItem[] }) {
  const [view, setView] = useState<ViewMode>('cards');
  const [sort, setSort] = useState<SortMode>('newest');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');
  const [expandedSlug, setExpandedSlug] = useState<string | null>(null);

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
      if (sort === 'highest_index') {
        const diff = (b.scorecard?.netIndex ?? -999) - (a.scorecard?.netIndex ?? -999);
        return diff !== 0 ? diff : (b.scorecard?.advances ?? 0) - (a.scorecard?.advances ?? 0);
      }
      if (sort === 'lowest_index') {
        const diff = (a.scorecard?.netIndex ?? 999) - (b.scorecard?.netIndex ?? 999);
        return diff !== 0 ? diff : (b.scorecard?.harms ?? 0) - (a.scorecard?.harms ?? 0);
      }
      const diff = (b.scorecard?.harms ?? 0) - (a.scorecard?.harms ?? 0);
      return diff !== 0 ? diff : (a.scorecard?.netIndex ?? 0) - (b.scorecard?.netIndex ?? 0);
    });

    return sorted;
  }, [items, filter, query, sort]);

  return (
    <div className="bs-pres-shell">
      {/* Calm, Plain-English Scoring Explainer */}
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
          <p className="bs-pres-calculus__pill">Scale: -100 to +100 · Fixed era baseline</p>
        </div>

        <p className="bs-pres-calculus__copy">
          Each president is scored across up to <strong>12 documented impact areas</strong> (from
          voting, courts, and policing to housing, HBCU education, federal funding, and health).
          Scores always show the <strong>Net Index</strong> alongside un-cancelled{' '}
          <strong>advances</strong> and <strong>harms</strong>, and personal enslavement is flagged
          separately so it is never averaged away.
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
            <span className="bs-vec-pill-num">—</span> Out of era
          </span>
        </div>

        <details className="bs-pres-calculus__details">
          <summary className="bs-pres-calculus__summary">
            Read the exact formula, era baselines, and all 12 impact areas
          </summary>
          <div className="bs-pres-calculus__expanded">
            <p className="bs-pres-calculus__formula-plain">
              <strong>Formula:</strong>{' '}
              <code>Net Index = round((Advances - Harms) / (2 × E) × 100)</code>, where{' '}
              <strong>E</strong> is the fixed number of impact areas that existed in that
              president&apos;s era (preventing short terms from inflating to ±100).
            </p>
            <div className="bs-pres-eras-grid">
              {Object.values(PRESIDENTIAL_ERAS).map((era) => (
                <div key={era.id} className="bs-pres-era-box">
                  <div className="bs-pres-era-box__top">
                    <strong>{era.label}</strong>
                    <span>{era.applicableVectors.length} areas</span>
                  </div>
                  <p>
                    {era.spanLabel} · max ±{era.applicableVectors.length * 2} pts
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
                    <span>{v.label}</span>
                  </dt>
                  <dd>{v.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </details>
      </section>

      {/* Refined Controls: Cards/List View Switch, Sort, Search, and 12-Area Filters */}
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
              placeholder="Search president, year, law, or act…"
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

      {/* Results: Empty, List View, or Cards View */}
      {visible.length === 0 ? (
        <p className="bs-prose">No presidents match this filter or search query.</p>
      ) : view === 'list' ? (
        <div className="bs-pres-list" role="list" aria-label="Presidents list">
          {visible.map(({ entry, scorecard }) => {
            const isExpanded = expandedSlug === entry.slug;
            const isInOfficeEnslaver = scorecard?.enslavementFlag === 'enslaved_in_office';
            const isPriorEnslaver = scorecard?.enslavementFlag === 'enslaved_before_office';
            const scoredCount = scorecard?.documentedCount ?? 0;

            return (
              <article
                key={entry.slug}
                id={`president-${entry.slug}`}
                role="listitem"
                className="bs-pres-row"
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
                            <span
                              key={cell.vector}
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
                            </span>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>

                  {scorecard ? (
                    <div className="bs-pres-row__score">
                      <span
                        className={`bs-pres-row__score-num bs-pres-score-num--${scorecard.bandTone}`}
                      >
                        {formatSignedScore(scorecard.netIndex)}
                      </span>
                      <span className="bs-pres-row__score-split">
                        <span className="bs-pres-split-adv">+{scorecard.advances}</span>
                        {' / '}
                        <span className="bs-pres-split-harm">-{scorecard.harms}</span>
                      </span>
                      <ScoreBalanceBar scorecard={scorecard} />
                    </div>
                  ) : null}

                  <div className="bs-pres-row__actions">
                    {scorecard ? (
                      <button
                        type="button"
                        onClick={() => setExpandedSlug(isExpanded ? null : entry.slug)}
                        aria-expanded={isExpanded}
                        className="bs-pres-card__toggle"
                      >
                        <FontAwesomeIcon
                          icon={isExpanded ? faChevronUp : faChevronDown}
                          className="bs-ico"
                          aria-hidden="true"
                        />
                        <span>{isExpanded ? 'Hide' : `Breakdown (${scoredCount})`}</span>
                      </button>
                    ) : null}
                    <Link href={entry.href} prefetch={false} className="bs-pres-card__dossier-link">
                      <span>Record</span>
                      <FontAwesomeIcon icon={faArrowRight} className="bs-ico" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                {scorecard && isExpanded ? (
                  <InlineCalculusDrawer title={entry.title} scorecard={scorecard} />
                ) : null}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="bs-pres-grid">
          {visible.map(({ entry, scorecard }) => {
            const isExpanded = expandedSlug === entry.slug;
            const isInOfficeEnslaver = scorecard?.enslavementFlag === 'enslaved_in_office';
            const isPriorEnslaver = scorecard?.enslavementFlag === 'enslaved_before_office';
            const scoredCount = scorecard?.documentedCount ?? 0;

            return (
              <article key={entry.slug} id={`president-${entry.slug}`} className="bs-pres-card">
                {/* Refined Editorial Header */}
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

                  {scorecard ? (
                    <div
                      className={`bs-pres-score-plate bs-pres-score-plate--${scorecard.bandTone}`}
                      aria-label={`Net score ${formatSignedScore(scorecard.netIndex)}: plus ${scorecard.advances} advances, minus ${scorecard.harms} harms across ${scorecard.eraApplicableCount} era areas`}
                    >
                      <span className="bs-pres-score-plate__eyebrow">Impact score</span>
                      <span className="bs-pres-score-plate__value">
                        {formatSignedScore(scorecard.netIndex)}
                      </span>
                      <ScoreBalanceBar scorecard={scorecard} />
                      <span className="bs-pres-score-plate__split">
                        <span className="bs-pres-split-adv">+{scorecard.advances} adv</span>
                        <span aria-hidden="true">·</span>
                        <span className="bs-pres-split-harm">-{scorecard.harms} harm</span>
                      </span>
                    </div>
                  ) : null}
                </div>

                {/* Dignified Non-Cancellable Enslavement Notice */}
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

                {/* Summary */}
                <div className="bs-pres-card__body">
                  <p className="bs-pres-card__summary">{entry.summary}</p>
                </div>

                {/* Refined 12-Area Visual Pills */}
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
                          cell.state === 'not_applicable' ? '—' : SCORE_SHORT[cell.state];
                        return (
                          <div
                            key={cell.vector}
                            role="listitem"
                            className={`bs-vec-cell ${stateCssClass(cell.state)} ${
                              isHighlighted ? 'bs-vec-cell--selected' : ''
                            }`}
                            title={
                              cell.assessment
                                ? `${cell.label} (${SCORE_SHORT[cell.state]}): ${cell.assessment.act} (${cell.assessment.year})`
                                : stateAccessibleLabel(cell.label, cell.state)
                            }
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

                {/* Expandable Inline Breakdown & Primary Citations */}
                {scorecard && isExpanded ? (
                  <InlineCalculusDrawer title={entry.title} scorecard={scorecard} />
                ) : null}

                {/* Calm Editorial Footer */}
                <div className="bs-pres-card__foot">
                  {scorecard ? (
                    <button
                      type="button"
                      onClick={() => setExpandedSlug(isExpanded ? null : entry.slug)}
                      aria-expanded={isExpanded}
                      className="bs-pres-card__toggle"
                    >
                      <FontAwesomeIcon
                        icon={isExpanded ? faChevronUp : faChevronDown}
                        className="bs-ico"
                        aria-hidden="true"
                      />
                      <span>
                        {isExpanded ? 'Hide breakdown' : `Score breakdown (${scoredCount})`}
                      </span>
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
    </div>
  );
}
