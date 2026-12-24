/**
 * Visual figures on `/methodology`, built in semantic HTML and CSS tokens so they reflow
 * cleanly across desktop, split-pane, and mobile viewports in both light and dark themes.
 *
 * The grade table is generated directly from `confidenceTierFromEvidenceInputs` via `gradeFor`,
 * so the figure cannot drift from the live rule.
 */
import React from 'react';
import type { ConfidenceTier } from '@repo/public-contracts/evidence';
import { GradeMeter } from '../../components/evidence/EvidenceList';
import { PrecisionDiagram } from '../../components/map-experience/precision-diagram';
import { ExpandableExhibit } from '../../components/patterns/ExpandableExhibit';
import { METHODOLOGY_MEDIA } from '../../lib/exhibit-media';
import { gradeFor, meterLevelFor } from './grade-rule';
import {
  CORRECTION_LOOP_STEPS,
  OPERATIONS_ROLES,
  PRECISION_LEVELS,
  RECORD_GRADE_DEFINITIONS,
  SOURCE_CORROBORATION_GROUPS,
  SOURCE_LINEAGE_STAGES,
  VERIFICATION_GATES,
} from './methodology-copy';

void React;

export { gradeFor };

/** Visual 5-gate filter showing pass flow vs. hold/quarantine branches before publication. */
export function VerificationGateDiagram() {
  return (
    <figure className="ds-meth-diagram" aria-label="Five verification gates before publication">
      <figcaption className="ds-meth-diagram__caption">
        Five gates between a draft and a public page. Any failure stops the record at that gate.
      </figcaption>
      <ExpandableExhibit
        variant="overlay"
        title="Five verification gates before publication"
        label="Expand five verification gates diagram fullscreen"
        expandedContent={
          <div className="ds-expandable-modal__media">
            {/* eslint-disable-next-line @next/next/no-img-element -- Fullscreen local 3D Blender plate */}
            <img
              src={`${METHODOLOGY_MEDIA}/verification-gates.webp`}
              width={960}
              height={420}
              alt="Five verification gates between a draft and a public record"
            />
            <p className="ds-expandable-modal__caption">
              Five gates between a draft and a public page. Any failure stops the record at that
              gate.
            </p>
          </div>
        }
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- Local 3D isometric Blender plate paired with gate cards. */}
        <img
          className="ds-meth-diagram__hero-plate"
          src={`${METHODOLOGY_MEDIA}/verification-gates.webp`}
          width={960}
          height={420}
          loading="lazy"
          alt=""
        />
      </ExpandableExhibit>
      <ol className="ds-gate-flow">
        {VERIFICATION_GATES.map((item) => (
          <li key={item.step} className="ds-gate-card">
            <div className="ds-gate-card__head">
              <span className="ds-gate-card__num">{item.step}</span>
              <strong className="ds-gate-card__title">{item.gate}</strong>
            </div>
            <p className="ds-gate-card__body">{item.checks}</p>
            <div className="ds-gate-card__stop">
              <span className="ds-gate-card__stop-tag">Hold</span>
              <span>{item.onFail}</span>
            </div>
          </li>
        ))}
      </ol>
    </figure>
  );
}

/** Four-role separation of powers across daily archive operations (no model names). */
export function OperationsLoopDiagram() {
  return (
    <figure
      className="ds-meth-diagram"
      aria-label="Separation of duties across local agent, independent reviewer, automated rules, and site owner"
    >
      <figcaption className="ds-meth-diagram__caption">
        Who handles what day to day, and the hard boundary each role cannot cross.
      </figcaption>
      <ol className="ds-ops-grid">
        {OPERATIONS_ROLES.map((item) => (
          <li key={item.step} className="ds-ops-card">
            <div className="ds-ops-card__head">
              <span className="ds-ops-card__step">{item.step}</span>
              <div>
                <strong className="ds-ops-card__role">{item.role}</strong>
                <span className="ds-ops-card__scope">{item.scope}</span>
              </div>
            </div>
            <ul className="ds-ops-card__list">
              {item.handles.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="ds-ops-card__limit">
              <strong>Boundary:</strong> {item.cannotDo}
            </p>
          </li>
        ))}
      </ol>
    </figure>
  );
}

/** Visual comparison of corroborating source lineages vs. discovery-only leads. */
export function SourceLadderDiagram() {
  return (
    <figure
      className="ds-meth-diagram"
      aria-label="Evidence chain and what counts toward independent corroboration"
    >
      <figcaption className="ds-meth-diagram__caption">
        How a URL becomes a citation, and which source types count toward independent corroboration.
      </figcaption>
      <ol className="ds-lineage-strip" aria-label="Evidence lineage stages">
        {SOURCE_LINEAGE_STAGES.map((stage, index) => (
          <li key={stage.title} className="ds-lineage-strip__step">
            <span className="ds-lineage-strip__index">{index + 1}</span>
            <strong className="ds-lineage-strip__title">{stage.title}</strong>
            <p className="ds-lineage-strip__body">{stage.body}</p>
          </li>
        ))}
      </ol>
      <div className="ds-corrob-split">
        <div className="ds-corrob-col ds-corrob-col--counts">
          <ExpandableExhibit
            variant="overlay"
            title="Independent corroboration lineages"
            label="Expand independent corroboration diagram fullscreen"
            expandedContent={
              <div className="ds-expandable-modal__media">
                {/* eslint-disable-next-line @next/next/no-img-element -- Fullscreen local 3D Blender plate */}
                <img
                  src={`${METHODOLOGY_MEDIA}/corrob-independent.webp`}
                  width={640}
                  height={384}
                  alt="Independent source lineages converging toward corroboration"
                />
                <p className="ds-expandable-modal__caption">
                  Independent source lineages that count toward corroboration.
                </p>
              </div>
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- Local 3D isometric Blender plate paired with visible corroboration text. */}
            <img
              className="ds-corrob-col__plate"
              src={`${METHODOLOGY_MEDIA}/corrob-independent.webp`}
              width={640}
              height={384}
              loading="lazy"
              alt=""
            />
          </ExpandableExhibit>
          <p className="ds-corrob-col__head">Counts toward corroboration</p>
          <ul className="ds-corrob-col__list">
            {SOURCE_CORROBORATION_GROUPS.counts.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="ds-corrob-col ds-corrob-col--bridge">
          <ExpandableExhibit
            variant="overlay"
            title="Single-lineage discovery leads"
            label="Expand discovery lead diagram fullscreen"
            expandedContent={
              <div className="ds-expandable-modal__media">
                {/* eslint-disable-next-line @next/next/no-img-element -- Fullscreen local 3D Blender plate */}
                <img
                  src={`${METHODOLOGY_MEDIA}/corrob-echo.webp`}
                  width={640}
                  height={384}
                  alt="Echoing sources tracing back to one discovery lead"
                />
                <p className="ds-expandable-modal__caption">
                  Discovery leads trace back to a single lineage and never count toward two
                  independent sources.
                </p>
              </div>
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- Local 3D isometric Blender plate paired with visible single-lineage text. */}
            <img
              className="ds-corrob-col__plate"
              src={`${METHODOLOGY_MEDIA}/corrob-echo.webp`}
              width={640}
              height={384}
              loading="lazy"
              alt=""
            />
          </ExpandableExhibit>
          <p className="ds-corrob-col__head">Discovery lead only (never counts toward two)</p>
          <ul className="ds-corrob-col__list">
            {SOURCE_CORROBORATION_GROUPS.discoveryOnly.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </figure>
  );
}

/** 3D isometric Blender diagram showing one released catalog feeding List, Map, and Record page. */
export function CatalogSurfacesDiagram() {
  return (
    <figure className="ds-meth-diagram" aria-label="One released catalog feeding three views">
      <figcaption className="ds-meth-diagram__caption">
        One released catalog, three ways in: the Archive list, the Map, and each Record page.
      </figcaption>
      <ExpandableExhibit
        variant="overlay"
        title="One released catalog feeding three views"
        label="Expand catalog surfaces diagram fullscreen"
        expandedContent={
          <div className="ds-expandable-modal__media">
            {/* eslint-disable-next-line @next/next/no-img-element -- Fullscreen local 3D Blender plate */}
            <img
              src={`${METHODOLOGY_MEDIA}/catalog-surfaces.webp`}
              width={960}
              height={420}
              alt="One released catalog feeding the Archive list, the Map, and each Record page"
            />
            <p className="ds-expandable-modal__caption">
              One released catalog, three ways in: the Archive list, the Map, and each Record page.
            </p>
          </div>
        }
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- Local 3D isometric Blender plate paired with catalog surface definitions. */}
        <img
          className="ds-meth-diagram__hero-plate"
          src={`${METHODOLOGY_MEDIA}/catalog-surfaces.webp`}
          width={960}
          height={420}
          loading="lazy"
          alt=""
        />
      </ExpandableExhibit>
    </figure>
  );
}

/** Visual 4-step public correction and errata feedback loop. */
export function CorrectionLifecycleDiagram() {
  return (
    <figure className="ds-meth-diagram" aria-label="How reader corrections reach the errata log">
      <figcaption className="ds-meth-diagram__caption">
        What happens when a reader challenges a published record.
      </figcaption>
      <ol className="ds-corr-flow">
        {CORRECTION_LOOP_STEPS.map((item) => (
          <li key={item.step} className="ds-corr-flow__step">
            <span className="ds-corr-flow__num">{item.step}</span>
            <strong className="ds-corr-flow__title">{item.title}</strong>
            <p className="ds-corr-flow__body">{item.body}</p>
          </li>
        ))}
      </ol>
    </figure>
  );
}

/** The one statement of what each grade means. */
export function GradeKey() {
  return (
    <dl className="ds-grade-key" aria-label="What each grade means">
      {RECORD_GRADE_DEFINITIONS.map((entry) => (
        <div key={entry.grade} className="ds-grade-key__row">
          <dt className="ds-grade-key__grade" data-ungraded={entry.grade.length > 1 || undefined}>
            <span className="ds-grade-key__letter">{entry.grade}</span>
            <GradeMeter level={meterLevelFor(entry.grade)} />
          </dt>
          <dd className="ds-grade-key__meaning">{entry.meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

const LEVELS: readonly { readonly tier: ConfidenceTier; readonly label: string }[] = [
  { tier: 'high', label: 'High' },
  { tier: 'medium', label: 'Medium' },
  { tier: 'low', label: 'Low' },
];

/** Independent-source counts the rule distinguishes: at most one, and two or more. */
const COLUMNS = [
  { sources: 1, label: 'One independent source' },
  { sources: 2, label: 'Two or more' },
] as const;

/** What moves a grade: strongest claim down the side, independent sources across the top. */
export function GradeMatrix() {
  return (
    <figure className="ds-grade-matrix">
      <figcaption className="ds-grade-matrix__caption">
        What moves a grade. A second independent source lifts a record one letter, unless its
        strongest claim is low.
      </figcaption>
      <table className="ds-grade-matrix__table">
        <thead>
          <tr>
            <th scope="col" className="ds-grade-matrix__corner">
              Strongest claim
            </th>
            {COLUMNS.map((column) => (
              <th key={column.sources} scope="col">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {LEVELS.map((level) => (
            <tr key={level.tier}>
              <th scope="row">{level.label}</th>
              {COLUMNS.map((column) => {
                const grade = gradeFor(level.tier, column.sources);
                const lifted = column.sources > 1 && grade !== gradeFor(level.tier, 1);
                return (
                  <td key={column.sources} data-grade={grade}>
                    <GradeMeter level={meterLevelFor(grade)} small />
                    <span className="ds-grade-matrix__letter">{grade}</span>
                    {lifted ? (
                      <span className="ds-grade-matrix__moved">
                        up from {gradeFor(level.tier, 1)}
                      </span>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">No cited source</th>
            <td colSpan={COLUMNS.length}>
              <span className="ds-grade-matrix__none">Not graded</span>
            </td>
          </tr>
        </tfoot>
      </table>
    </figure>
  );
}

/** How sharp a point may be, coarsest first. The examples use a fictional district. */
export function PrecisionLadder() {
  return (
    <figure className="ds-precision-ladder">
      <figcaption className="ds-precision-ladder__caption">
        Reading the map symbols · illustrated examples
      </figcaption>
      <ol className="ds-precision-ladder__steps">
        {PRECISION_LEVELS.map((step) => (
          <li key={step.level} className="ds-precision-ladder__step">
            <PrecisionDiagram precision={step.precision} />
            <span className="ds-precision-ladder__level">{step.level}</span>
            <span className="ds-precision-ladder__drawn">{step.drawn}</span>
          </li>
        ))}
      </ol>
      <p className="ds-trust-note">
        These streets are fictional. The archive never maps a living person’s private residence.
      </p>
    </figure>
  );
}
