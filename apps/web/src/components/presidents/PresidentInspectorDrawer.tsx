'use client';

/**
 * Fixed slide-over Evidence Inspector Drawer for `/presidents`.
 * Lives outside document flow so opening, switching, or closing a president's breakdown
 * shifts zero pixels on the main grid, list, plot, or matrix.
 */
import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowRight,
  faArrowUpRightFromSquare,
  faUserLock,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import type { PresidentialContextEntry } from '../../lib/presidents/presidential-context';
import {
  assessmentSources,
  SCORE_LABELS,
  formatSignedScore,
  selectScoreView,
  type ImpactVectorKey,
  type PresidentialScoreBreakdown,
  type ScoringLens,
  type VectorScoreState,
} from '../../lib/presidents/presidential-scoring';
import { IMPACT_VECTOR_ICONS } from './vector-icons';
import './presidents-story-stage.css';

void React;

function stateCssClass(state: VectorScoreState): string {
  if (state === 2) return 'bs-vec-cell--pos2';
  if (state === 1) return 'bs-vec-cell--pos1';
  if (state === 0) return 'bs-vec-cell--mixed';
  if (state === -1) return 'bs-vec-cell--neg1';
  if (state === -2) return 'bs-vec-cell--neg2';
  if (state === 'not_applicable') return 'bs-vec-cell--na';
  return 'bs-vec-cell--empty';
}

export function PresidentInspectorDrawer({
  entry,
  scorecard,
  lens,
  onLensChange,
  focusVector,
  onClose,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
}: {
  readonly entry: PresidentialContextEntry;
  readonly scorecard: PresidentialScoreBreakdown;
  readonly lens: ScoringLens;
  readonly onLensChange: (lens: ScoringLens) => void;
  readonly focusVector: ImpactVectorKey | null;
  readonly onClose: () => void;
  readonly onPrev: () => void;
  readonly onNext: () => void;
  readonly hasPrev: boolean;
  readonly hasNext: boolean;
}) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const activeScore = selectScoreView(scorecard, lens);
  const altLens: ScoringLens = lens === 'structural' ? 'equal' : 'structural';
  const altScore = selectScoreView(scorecard, altLens);
  const scoredCells = scorecard.cells.filter((c) => typeof c.state === 'number' && c.assessment);
  const isInOfficeEnslaver = scorecard.enslavementFlag === 'enslaved_in_office';
  const isPriorEnslaver = scorecard.enslavementFlag === 'enslaved_before_office';

  useEffect(() => {
    closeBtnRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!focusVector) return;
    const el = document.getElementById(`inspector-vec-${entry.slug}-${focusVector}`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [entry.slug, focusVector]);

  return (
    <div className="bs-pres-inspector-backdrop" onClick={onClose} role="presentation">
      <aside
        className="bs-pres-inspector"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pres-inspector-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bs-pres-inspector__head">
          <div className="bs-pres-inspector__identity">
            <div className="bs-pres-inspector__kicker">
              <span>{entry.positionLabel || `#${entry.position}`}</span>
              <span aria-hidden="true">·</span>
              <span>{entry.eraLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{scorecard.era.label}</span>
            </div>
            <h2 id="pres-inspector-title" className="bs-pres-inspector__title">
              {entry.title}
            </h2>
          </div>

          <div className="bs-pres-inspector__nav">
            <button
              type="button"
              onClick={onPrev}
              disabled={!hasPrev}
              className="bs-pres-inspector__icon-btn"
              aria-label="Previous president"
              title="Previous president"
            >
              <FontAwesomeIcon icon={faArrowLeft} className="bs-ico" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!hasNext}
              className="bs-pres-inspector__icon-btn"
              aria-label="Next president"
              title="Next president"
            >
              <FontAwesomeIcon icon={faArrowRight} className="bs-ico" aria-hidden="true" />
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              className="bs-pres-inspector__icon-btn"
              aria-label="Close evidence breakdown"
              title="Close (Esc)"
            >
              <FontAwesomeIcon icon={faXmark} className="bs-ico" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="bs-pres-inspector__body">
          {/* Score Comparison Header */}
          <div className="bs-pres-inspector__score-strip">
            <div className={`bs-pres-score-plate bs-pres-score-plate--${activeScore.bandTone}`}>
              <span className="bs-pres-score-plate__eyebrow">
                {lens === 'structural' ? 'Structural score' : 'Equal-weight score'}
              </span>
              <span className="bs-pres-score-plate__value">
                {formatSignedScore(activeScore.netIndex)}
              </span>
              <span className="bs-pres-score-plate__split">
                <span className="bs-pres-split-adv">+{activeScore.advances} adv</span>
                <span aria-hidden="true">·</span>
                <span className="bs-pres-split-harm">-{activeScore.harms} harm</span>
              </span>
            </div>

            <div className="bs-pres-inspector__math-box">
              <div className="bs-pres-inspector__lens-row">
                <span className="bs-pres-inspector__band">{activeScore.bandLabel}</span>
                <button
                  type="button"
                  onClick={() => onLensChange(altLens)}
                  className="bs-pres-inspector__lens-toggle"
                >
                  {altLens === 'structural'
                    ? `Structural: ${formatSignedScore(altScore.netIndex)}`
                    : `Equal weight: ${formatSignedScore(altScore.netIndex)}`}
                </button>
              </div>
              <p className="bs-pres-inspector__formula">
                <code>{activeScore.formulaText}</code>
              </p>
              <p className="bs-pres-inspector__meta">
                {scorecard.documentedCount} of {scorecard.eraApplicableCount} era areas documented
                {scorecard.mixedCount > 0 ? ` · ${scorecard.mixedCount} mixed` : ''}
              </p>
              <p className="bs-pres-inspector__meta">
                Documented-action rubric (not measured causal effect).
              </p>
            </div>
          </div>

          {isInOfficeEnslaver || isPriorEnslaver ? (
            <div
              className={`bs-pres-enslave-flag bs-pres-enslave-flag--inspector ${
                isInOfficeEnslaver ? 'bs-pres-enslave-flag--office' : 'bs-pres-enslave-flag--prior'
              }`}
            >
              <FontAwesomeIcon icon={faUserLock} className="bs-ico" aria-hidden="true" />
              <span>
                <strong>
                  {isInOfficeEnslaver
                    ? 'Enslaved people while in office:'
                    : 'Enslaved people prior to office:'}
                </strong>{' '}
                {scorecard.enslavementDetail}
              </span>
            </div>
          ) : null}

          <ul className="bs-pres-drawer__list">
            {scoredCells.map((cell) => {
              const a = cell.assessment!;
              const isFocused = focusVector === cell.vector;
              return (
                <li
                  key={cell.vector}
                  id={`inspector-vec-${entry.slug}-${cell.vector}`}
                  className={`bs-pres-drawer__item ${
                    isFocused ? 'bs-pres-drawer__item--focused' : ''
                  }`}
                >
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
                  {assessmentSources(a).map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bs-pres-drawer__src"
                    >
                      <span>{src.label}</span>
                      <FontAwesomeIcon
                        icon={faArrowUpRightFromSquare}
                        className="bs-ico"
                        aria-hidden="true"
                      />
                    </a>
                  ))}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="bs-pres-inspector__foot">
          <Link href={entry.href} prefetch={false} className="bs-pres-card__dossier-link">
            <span>Open full presidential record ({entry.referenceCount} sources)</span>
            <FontAwesomeIcon icon={faArrowRight} className="bs-ico" aria-hidden="true" />
          </Link>
        </div>
      </aside>
    </div>
  );
}
