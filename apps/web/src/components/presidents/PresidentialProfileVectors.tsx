'use client';

/**
 * Calm, hairline-ruled Impact Scorecard for `/presidents/[slug]`.
 * Presents the Structural/Equal score readout, proportional advances/harms bar,
 * non-cancellable enslavement standing note, filterable primary-sourced ledger,
 * and optional federal HBCU fiscal ledger without 12-box card clutter.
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
  assessmentSources,
  SCORE_LABELS,
  formatSignedScore,
  selectScoreView,
  type ScoringLens,
  type VectorScoreState,
} from '../../lib/presidents/presidential-scoring';
import { getPresidentialScoreBreakdown } from '../../lib/presidents/presidential-scorecards';
import { formatUsdCompact, getPresidentialFiscalLedger } from '@repo/domain/presidents';
import { getPlainMeaning } from '@repo/public-contracts/plain-meaning';
import { WhatThisMeans } from '@repo/ui';
import { IMPACT_VECTOR_ICONS } from './vector-icons';
import './presidents-profile.css';

void React;

type DetailFilter = 'all' | 'advances' | 'mixed' | 'harms';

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

  const documentedCells = useMemo(() => {
    if (!scorecard) return [];
    return scorecard.cells.filter((c) => c.assessment !== undefined);
  }, [scorecard]);

  const unscoredInEra = useMemo(() => {
    if (!scorecard) return [];
    return scorecard.cells.filter(
      (c) => c.state !== 'not_applicable' && c.assessment === undefined,
    );
  }, [scorecard]);

  const visibleCells = useMemo(() => {
    if (filter === 'all') return documentedCells;
    if (filter === 'advances') {
      return documentedCells.filter((c) => typeof c.state === 'number' && c.state > 0);
    }
    if (filter === 'mixed') return documentedCells.filter((c) => c.state === 0);
    return documentedCells.filter((c) => typeof c.state === 'number' && c.state < 0);
  }, [documentedCells, filter]);

  if (!scorecard) return null;

  const activeScore = selectScoreView(scorecard, lens);
  const isInOfficeEnslaver = scorecard.enslavementFlag === 'enslaved_in_office';
  const isPriorEnslaver = scorecard.enslavementFlag === 'enslaved_before_office';
  const maxPts = Math.max(activeScore.maxPoints, 1);
  const advPct = Math.min(100, Math.round((activeScore.advances / maxPts) * 100));
  const harmPct = Math.min(100, Math.round((activeScore.harms / maxPts) * 100));
  const advCount = documentedCells.filter((c) => typeof c.state === 'number' && c.state > 0).length;
  const harmCount = documentedCells.filter(
    (c) => typeof c.state === 'number' && c.state < 0,
  ).length;

  return (
    <section
      id="impact-scorecard"
      className="bs-detail-scorecard"
      aria-labelledby="pres-vectors-heading"
    >
      <div className="bs-detail-scorecard__top">
        <div className="bs-detail-scorecard__lead">
          <p className="bs-kicker bs-kicker--light" style={{ margin: '0 0 6px' }}>
            <FontAwesomeIcon
              icon={faLandmark}
              className="bs-ico bs-ico--copper"
              aria-hidden="true"
            />
            <span>
              {scorecard.era.label} · {scorecard.documentedCount} of {scorecard.eraApplicableCount}{' '}
              areas documented
            </span>
          </p>
          <h2 id="pres-vectors-heading" className="bs-detail-scorecard__title">
            Impact scorecard
          </h2>
          <p className="bs-detail-scorecard__math">
            +{activeScore.advances} points for advances minus {activeScore.harms} for harms
            {scorecard.mixedCount > 0 ? `, ${scorecard.mixedCount} mixed` : ''} across{' '}
            {scorecard.eraApplicableCount} era areas (out of {activeScore.maxPoints} possible in
            this era).
          </p>
        </div>

        <div
          className="bs-detail-scorecard__readout"
          aria-label={`${lens === 'structural' ? 'Structural' : 'Equal weight'} score ${formatSignedScore(activeScore.netIndex)}: plus ${activeScore.advances} advances, minus ${activeScore.harms} harms`}
        >
          <span className={`bs-detail-scorecard__num bs-pres-score-num--${activeScore.bandTone}`}>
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

      <p className="bs-detail-scorecard__rubric" role="note">
        <strong className="bs-detail-scorecard__rubric-label">
          Documented official actions (not measured economic outcomes).
        </strong>{' '}
        Scores measure official actions taken in office, weighted by how lasting the law or order
        was, across areas that existed during this presidency.
      </p>

      <WhatThisMeans {...getPlainMeaning('presidentScorecard')} compact />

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

      <div className="bs-detail-scorecard__controls">
        <div className="bs-pres-vector-bar" role="group" aria-label="Filter documented areas">
          {(
            [
              { id: 'all', label: `Documented (${documentedCells.length})` },
              { id: 'advances', label: `Advances (${advCount})` },
              { id: 'mixed', label: `Mixed (${scorecard.mixedCount})` },
              { id: 'harms', label: `Harms (${harmCount})` },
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

        <div className="bs-pres-view-switch" role="group" aria-label="Scoring weight lens">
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
            Equal ({formatSignedScore(scorecard.netIndex)})
          </button>
        </div>
      </div>

      {/* Hairline-Ruled Documented Areas Ledger */}
      <ul className="bs-detail-scorecard__list" aria-label="Documented area assessments">
        {visibleCells.length === 0 ? (
          <li className="bs-detail-scorecard__item bs-detail-scorecard__item--quiet">
            <p className="bs-pres-drawer__note" style={{ margin: 0 }}>
              No documented areas in this category.
            </p>
          </li>
        ) : (
          visibleCells.map((cell) => {
            const a = cell.assessment!;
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

                <p className="bs-pres-drawer__act">
                  <strong>{a.act}</strong> · {a.year} · {a.role}
                  {cell.instrument ? (
                    <span className="bs-pres-weight-meta">
                      {' '}
                      · {cell.instrument.shortLabel} (
                      {cell.weightedPoints !== undefined
                        ? formatSignedScore(cell.weightedPoints)
                        : '0'}{' '}
                      wtd)
                    </span>
                  ) : null}
                </p>
                <p className="bs-pres-drawer__note">{a.note}</p>
                {assessmentSources(a).map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bs-pres-drawer__src"
                  >
                    <span>Source: {src.label}</span>
                    <FontAwesomeIcon
                      icon={faArrowUpRightFromSquare}
                      className="bs-ico"
                      aria-hidden="true"
                    />
                  </a>
                ))}
              </li>
            );
          })
        )}

        {filter === 'all' && unscoredInEra.length > 0 ? (
          <li className="bs-detail-scorecard__item bs-detail-scorecard__item--quiet">
            <p className="bs-pres-drawer__note" style={{ margin: 0 }}>
              <strong>No major documented act in {scorecard.era.label} baseline:</strong>{' '}
              {unscoredInEra.map((cell) => cell.label).join(', ')}.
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
