'use client';

/**
 * Refined Editorial 12-Area Impact Scorecard for `/presidents/[slug]`.
 * Presents the transparent Impact Score, proportional Advances/Harms bar,
 * plain-language calculation, non-cancellable enslavement note, and filterable
 * primary-sourced assessments with direct clickable links.
 */
import React, { useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowUpRightFromSquare,
  faLandmark,
  faUserLock,
} from '@fortawesome/free-solid-svg-icons';
import type { PresidentialContextEntry } from '../../lib/presidents/presidential-context';
import {
  SCORE_LABELS,
  SCORE_SHORT,
  formatSignedScore,
  selectScoreView,
  type ImpactVectorKey,
  type ScoringLens,
  type VectorScoreState,
} from '../../lib/presidents/presidential-scoring';
import { getPresidentialScoreBreakdown } from '../../lib/presidents/presidential-scorecards';
import {
  formatUsdCompact,
  getPresidentialFiscalLedger,
} from '../../lib/presidents/presidential-funding';
import { IMPACT_VECTOR_ICONS } from './vector-icons';

void React;

type DetailFilter = 'all' | 'advances' | 'mixed' | 'harms' | ImpactVectorKey;

function stateCssClass(state: VectorScoreState): string {
  if (state === 2) return 'bs-vec-cell--pos2';
  if (state === 1) return 'bs-vec-cell--pos1';
  if (state === 0) return 'bs-vec-cell--mixed';
  if (state === -1) return 'bs-vec-cell--neg1';
  if (state === -2) return 'bs-vec-cell--neg2';
  if (state === 'not_applicable') return 'bs-vec-cell--na';
  return 'bs-vec-cell--empty';
}

export function PresidentialProfileVectors({
  entry,
}: {
  readonly entry: PresidentialContextEntry;
}) {
  const scorecard = getPresidentialScoreBreakdown(entry.slug);
  const fiscalLedger = getPresidentialFiscalLedger(entry.slug);
  const [filter, setFilter] = useState<DetailFilter>('all');
  const [lens, setLens] = useState<ScoringLens>('structural');

  const visibleCells = useMemo(() => {
    if (!scorecard) return [];
    const inEra = scorecard.cells.filter((c) => c.state !== 'not_applicable');
    if (filter === 'all') return inEra;
    if (filter === 'advances')
      return inEra.filter((c) => typeof c.state === 'number' && c.state > 0);
    if (filter === 'mixed') return inEra.filter((c) => c.state === 0);
    if (filter === 'harms') return inEra.filter((c) => typeof c.state === 'number' && c.state < 0);
    return inEra.filter((c) => c.vector === filter);
  }, [scorecard, filter]);

  if (!scorecard) return null;

  const activeScore = selectScoreView(scorecard, lens);
  const isInOfficeEnslaver = scorecard.enslavementFlag === 'enslaved_in_office';
  const isPriorEnslaver = scorecard.enslavementFlag === 'enslaved_before_office';
  const maxPts = Math.max(activeScore.maxPoints, 1);
  const advPct = Math.min(100, Math.round((activeScore.advances / maxPts) * 100));
  const harmPct = Math.min(100, Math.round((activeScore.harms / maxPts) * 100));

  return (
    <section
      id="impact-scorecard"
      className="bs-detail-scorecard"
      aria-labelledby="pres-vectors-heading"
    >
      <div className="bs-detail-scorecard__top">
        <div>
          <p className="bs-kicker bs-kicker--light" style={{ margin: '0 0 6px' }}>
            <FontAwesomeIcon
              icon={faLandmark}
              className="bs-ico bs-ico--copper"
              aria-hidden="true"
            />
            <span>
              {scorecard.era.label} · {scorecard.eraApplicableCount} era areas evaluated
            </span>
          </p>
          <h2 id="pres-vectors-heading" className="bs-detail-scorecard__title">
            Impact across 12 areas
          </h2>
          <p className="bs-detail-scorecard__math">
            +{activeScore.advances} advance points minus {activeScore.harms} harm points
            {scorecard.mixedCount > 0 ? `, ${scorecard.mixedCount} mixed` : ''} across{' '}
            {scorecard.eraApplicableCount} areas (baseline {activeScore.maxPoints}) yields{' '}
            <strong>{formatSignedScore(activeScore.netIndex)}</strong>.
          </p>
          <div
            className="bs-pres-view-switch"
            role="group"
            aria-label="Scoring weight lens"
            style={{ marginTop: '10px', width: 'fit-content' }}
          >
            <button
              type="button"
              onClick={() => setLens('structural')}
              aria-pressed={lens === 'structural'}
              className={`bs-pres-view-btn ${lens === 'structural' ? 'bs-pres-view-btn--active' : ''}`}
            >
              Structural ({formatSignedScore(scorecard.structural.netIndex)})
            </button>
            <button
              type="button"
              onClick={() => setLens('equal')}
              aria-pressed={lens === 'equal'}
              className={`bs-pres-view-btn ${lens === 'equal' ? 'bs-pres-view-btn--active' : ''}`}
            >
              Equal weight ({formatSignedScore(scorecard.netIndex)})
            </button>
          </div>
        </div>

        <div className={`bs-pres-score-plate bs-pres-score-plate--${activeScore.bandTone}`}>
          <span className="bs-pres-score-plate__eyebrow">
            {lens === 'structural' ? 'Structural score' : 'Equal weight'}
          </span>
          <span className="bs-pres-score-plate__value">
            {formatSignedScore(activeScore.netIndex)}
          </span>
          <div className="bs-pres-bar" aria-hidden="true">
            <span className="bs-pres-bar__track">
              {advPct > 0 ? (
                <span className="bs-pres-bar__adv" style={{ width: `${advPct}%` }} />
              ) : null}
              {harmPct > 0 ? (
                <span className="bs-pres-bar__harm" style={{ width: `${harmPct}%` }} />
              ) : null}
            </span>
          </div>
          <span className="bs-pres-score-plate__split">
            <span className="bs-pres-split-adv">+{activeScore.advances} adv</span>
            <span aria-hidden="true">·</span>
            <span className="bs-pres-split-harm">-{activeScore.harms} harm</span>
          </span>
        </div>
      </div>

      {isInOfficeEnslaver || isPriorEnslaver ? (
        <div
          className={`bs-pres-enslave-flag ${
            isInOfficeEnslaver ? 'bs-pres-enslave-flag--office' : 'bs-pres-enslave-flag--prior'
          }`}
        >
          <FontAwesomeIcon icon={faUserLock} className="bs-ico" aria-hidden="true" />
          <span>
            <strong>
              {isInOfficeEnslaver
                ? 'Enslaved people while in office'
                : 'Enslaved people prior to office'}
              :
            </strong>{' '}
            {scorecard.enslavementDetail}
          </span>
        </div>
      ) : null}

      {/* Refined 12-Area Interactive Strip */}
      <div
        className="bs-pres-matrix bs-pres-matrix--detail"
        role="group"
        aria-label="Filter by impact area"
      >
        {scorecard.cells.map((cell) => {
          const isNa = cell.state === 'not_applicable';
          const selected = filter === cell.vector;
          const glyph = isNa ? 'n/a' : SCORE_SHORT[cell.state];
          return (
            <button
              key={cell.vector}
              type="button"
              disabled={isNa}
              aria-pressed={selected}
              onClick={() => setFilter(selected ? 'all' : cell.vector)}
              className={`bs-vec-cell bs-vec-cell--btn ${stateCssClass(cell.state)} ${
                selected ? 'bs-vec-cell--selected' : ''
              }`}
              title={
                cell.assessment
                  ? `${cell.label} (${SCORE_SHORT[cell.state]}): ${cell.assessment.act}`
                  : cell.label
              }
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
          );
        })}
      </div>

      {/* Filter Tabs */}
      <div className="bs-pres-vector-bar" role="group" aria-label="Filter documented areas">
        {(
          [
            { id: 'all', label: `All areas (${scorecard.eraApplicableCount})` },
            {
              id: 'advances',
              label: `Advances (${scorecard.cells.filter((c) => typeof c.state === 'number' && c.state > 0).length})`,
            },
            {
              id: 'mixed',
              label: `Mixed (${scorecard.mixedCount})`,
            },
            {
              id: 'harms',
              label: `Harms (${scorecard.cells.filter((c) => typeof c.state === 'number' && c.state < 0).length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            aria-pressed={filter === tab.id}
            className={`bs-pres-chip ${filter === tab.id ? 'bs-pres-chip--active' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Editorial Hairline-Ruled Ledger */}
      <ul className="bs-detail-scorecard__list" aria-label="Documented area assessments">
        {(filter === 'all'
          ? visibleCells.filter((cell) => cell.assessment !== undefined)
          : visibleCells
        ).map((cell) => {
          const a = cell.assessment;
          return (
            <li key={cell.vector} className="bs-detail-scorecard__item">
              <div className="bs-detail-scorecard__item-head">
                <span className="bs-pres-drawer__vec">
                  <FontAwesomeIcon
                    icon={IMPACT_VECTOR_ICONS[cell.vector]}
                    className="bs-ico bs-ico--copper"
                    aria-hidden="true"
                  />
                  <strong>{cell.label}</strong>
                </span>
                <span className={`bs-vec-badge ${stateCssClass(cell.state)}`}>
                  {typeof cell.state === 'number'
                    ? SCORE_LABELS[cell.state]
                    : 'No major documented act'}
                </span>
              </div>

              {a ? (
                <>
                  {cell.instrument ? (
                    <div className="bs-pres-drawer__weights">
                      <span
                        className={`bs-pres-tier-pill bs-pres-tier-pill--${cell.instrument.tier}`}
                      >
                        {cell.instrument.shortLabel}
                      </span>
                      <span className="bs-pres-weight-meta">
                        Domain {cell.domainWeight}x · Weighted{' '}
                        <strong>
                          {cell.weightedPoints !== undefined
                            ? formatSignedScore(cell.weightedPoints)
                            : '0'}
                        </strong>
                      </span>
                    </div>
                  ) : null}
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
                    <span>Source: {a.sourceLabel}</span>
                    <FontAwesomeIcon
                      icon={faArrowUpRightFromSquare}
                      className="bs-ico"
                      aria-hidden="true"
                    />
                  </a>
                </>
              ) : (
                <p className="bs-pres-drawer__note">
                  No major documented presidential statute, executive order, or federal action in
                  this area during this term. Included in the {scorecard.eraApplicableCount}-area
                  era baseline.
                </p>
              )}
            </li>
          );
        })}

        {filter === 'all' && visibleCells.some((cell) => cell.assessment === undefined) ? (
          <li className="bs-detail-scorecard__item bs-detail-scorecard__item--quiet">
            <p className="bs-pres-drawer__note" style={{ margin: 0 }}>
              <strong>
                Also in the {scorecard.eraApplicableCount}-area {scorecard.era.label} baseline (no
                major documented presidential act):
              </strong>{' '}
              {visibleCells
                .filter((cell) => cell.assessment === undefined)
                .map((cell) => cell.label)
                .join(', ')}
              .
            </p>
          </li>
        ) : null}
      </ul>

      {fiscalLedger ? (
        <div id="fiscal-ledger" className="bs-detail-fiscal">
          <div className="bs-detail-fiscal__head">
            <span className="bs-detail-fiscal__badge">{fiscalLedger.regimeMeta.badgeLabel}</span>
            <h3 className="bs-detail-fiscal__title">
              Federal HBCU &amp; institutional funding ledger
            </h3>
            <p className="bs-detail-scorecard__math">{fiscalLedger.coverageNote}</p>
          </div>

          {fiscalLedger.annualizedNcsesRealUsd !== undefined ||
          fiscalLedger.annualizedEdBaselineRealUsd !== undefined ? (
            <div className="bs-detail-fiscal__stats">
              {fiscalLedger.annualizedNcsesRealUsd !== undefined ? (
                <div className="bs-detail-fiscal__stat">
                  <span className="bs-detail-fiscal__stat-label">
                    Multi-agency S&amp;E obligations (avg/yr)
                  </span>
                  <strong className="bs-detail-fiscal__stat-val">
                    {formatUsdCompact(fiscalLedger.annualizedNcsesRealUsd)}
                  </strong>
                  <span className="bs-detail-fiscal__stat-sub">
                    Constant FY 2024 USD · {fiscalLedger.avgNcsesShareNddPct?.toFixed(3)}% of
                    non-defense discretionary
                  </span>
                </div>
              ) : null}

              {fiscalLedger.annualizedEdBaselineRealUsd !== undefined ? (
                <div className="bs-detail-fiscal__stat">
                  <span className="bs-detail-fiscal__stat-label">
                    ED Title III recurring baseline (avg/yr)
                  </span>
                  <strong className="bs-detail-fiscal__stat-val">
                    {formatUsdCompact(fiscalLedger.annualizedEdBaselineRealUsd)}
                  </strong>
                  <span className="bs-detail-fiscal__stat-sub">
                    Part B discretionary + Part F mandatory (FY 2024 USD)
                  </span>
                </div>
              ) : null}

              {fiscalLedger.isolatedEmergencyRealUsd > 0 ? (
                <div className="bs-detail-fiscal__stat">
                  <span className="bs-detail-fiscal__stat-label">
                    Isolated one-time emergency relief
                  </span>
                  <strong className="bs-detail-fiscal__stat-val">
                    {formatUsdCompact(fiscalLedger.isolatedEmergencyRealUsd)}
                  </strong>
                  <span className="bs-detail-fiscal__stat-sub">
                    HEERF 84.425J (FY 2024 USD; excluded from baseline)
                  </span>
                </div>
              ) : null}

              {fiscalLedger.isolatedDebtDischargeRealUsd > 0 ? (
                <div className="bs-detail-fiscal__stat">
                  <span className="bs-detail-fiscal__stat-label">
                    Isolated Capital Financing debt discharge
                  </span>
                  <strong className="bs-detail-fiscal__stat-val">
                    {formatUsdCompact(fiscalLedger.isolatedDebtDischargeRealUsd)}
                  </strong>
                  <span className="bs-detail-fiscal__stat-sub">
                    Enacted Dec. 2020; executed 2021 (excluded from baseline)
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}

          {fiscalLedger.milestones.length > 0 ? (
            <ul className="bs-detail-scorecard__list">
              {fiscalLedger.milestones.map((m) => (
                <li key={`${m.year}-${m.title}`} className="bs-detail-scorecard__item">
                  <p className="bs-pres-drawer__act">
                    <strong>{m.title}</strong> · {m.year} · {m.role}
                  </p>
                  <p className="bs-pres-drawer__note">{m.detail}</p>
                  <a
                    href={m.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bs-pres-drawer__src"
                  >
                    <span>Source: {m.sourceLabel}</span>
                    <FontAwesomeIcon
                      icon={faArrowUpRightFromSquare}
                      className="bs-ico"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
