'use client';

/**
 * Interactive flat-matte SVG visual plots for `/presidents`.
 * Supports two complementary lenses:
 * - Chronological Timeline (1789 to Present): diverging stems from zero across eras
 * - Advances vs. Harms Scatter: un-cancelled advances against harms with parity diagonal
 * Clicking any president opens the non-shifting inspector drawer without moving the page.
 */
import React, { useMemo, useState } from 'react';
import type { PresidentialContextEntry } from '../../lib/presidents/presidential-context';
import {
  extractLatestTermStart,
  formatSignedScore,
  selectScoreView,
  type PresidentialScoreBreakdown,
  type ScoringLens,
} from '../../lib/presidents/presidential-scoring';
import './presidents-story-stage.css';

void React;

export type PlotPresidentItem = {
  readonly entry: PresidentialContextEntry;
  readonly scorecard?: PresidentialScoreBreakdown | undefined;
};

type PlotMode = 'timeline' | 'scatter';

export type LabelBox = {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
};

export type LabelCandidateInput = {
  readonly slug: string;
  readonly text: string;
  readonly cx: number;
  readonly cy: number;
  readonly priority: number;
  readonly tieBreak: number;
  readonly isActive: boolean;
  readonly preferBelow?: boolean;
};

export type PlacedPlotLabel = {
  readonly slug: string;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly textAnchor: 'start' | 'middle' | 'end';
  readonly leader: boolean;
  readonly box: LabelBox;
  readonly isActive: boolean;
};

type PlotBounds = {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
};

const LANDMARK_SLUGS = new Set([
  'george-washington',
  'andrew-jackson',
  'abraham-lincoln',
  'andrew-johnson',
  'ulysses-s-grant',
  'woodrow-wilson',
  'franklin-d-roosevelt',
  'harry-s-truman',
  'lyndon-b-johnson',
  'ronald-reagan',
  'barack-obama',
  'donald-trump',
  'joe-biden',
]);

function lastName(title: string): string {
  const parts = title.trim().split(/\s+/u);
  const last = parts[parts.length - 1] ?? title;
  if (title.includes('Adams')) return title.includes('Quincy') ? 'J.Q. Adams' : 'J. Adams';
  if (title.includes('Johnson')) return title.includes('Lyndon') ? 'LBJ' : 'A. Johnson';
  if (title.includes('Roosevelt')) return title.includes('Franklin') ? 'FDR' : 'T. Roosevelt';
  if (title.includes('Bush')) return title.includes('H. W.') ? 'G.H.W. Bush' : 'G.W. Bush';
  if (title.includes('Harrison'))
    return title.includes('Benjamin') ? 'B. Harrison' : 'W.H. Harrison';
  return last;
}

function toneFill(tone: 'advance' | 'mixed' | 'harm' | 'thin'): string {
  if (tone === 'advance') return 'var(--bs-plot-advance, #1f6b47)';
  if (tone === 'harm') return 'var(--bs-plot-harm, #8f2d24)';
  if (tone === 'mixed') return 'var(--bs-plot-mixed, #8e4f2a)';
  return 'var(--bs-folio-muted, #6d675f)';
}

function measureLabelBox(
  x: number,
  y: number,
  textAnchor: 'start' | 'middle' | 'end',
  text: string,
  charW: number,
  labelH: number,
): LabelBox {
  const w = Math.max(28, text.length * charW + 8);
  const x1 = textAnchor === 'start' ? x - 2 : textAnchor === 'end' ? x - w + 2 : x - w / 2;
  const x2 = x1 + w;
  const y1 = y - labelH * 0.78;
  const y2 = y + labelH * 0.22;
  return { x1, y1, x2, y2 };
}

function boxesOverlap(a: LabelBox, b: LabelBox, pad: number): boolean {
  return !(a.x2 + pad <= b.x1 || b.x2 + pad <= a.x1 || a.y2 + pad <= b.y1 || b.y2 + pad <= a.y1);
}

function boxOverlapArea(a: LabelBox, b: LabelBox, pad: number): number {
  const ox = Math.min(a.x2 + pad, b.x2) - Math.max(a.x1 - pad, b.x1);
  const oy = Math.min(a.y2 + pad, b.y2) - Math.max(a.y1 - pad, b.y1);
  return ox > 0 && oy > 0 ? ox * oy : 0;
}

function leaderTarget(
  label: PlacedPlotLabel,
  cy: number,
): { readonly x2: number; readonly y2: number } {
  if (label.textAnchor === 'start') return { x2: label.box.x1 - 1, y2: label.y - 3 };
  if (label.textAnchor === 'end') return { x2: label.box.x2 + 1, y2: label.y - 3 };
  return { x2: label.x, y2: label.y > cy ? label.box.y1 - 1 : label.box.y2 + 1 };
}

function boxInBounds(box: LabelBox, bounds: PlotBounds): boolean {
  return (
    box.x1 >= bounds.minX && box.x2 <= bounds.maxX && box.y1 >= bounds.minY && box.y2 <= bounds.maxY
  );
}

/**
 * Deterministic greedy SVG label-collision solver.
 * Places active (selected/hovered) labels first, then landmarks and secondary labels in a
 * deterministic order, trying candidate offsets around each marker and suppressing secondary
 * labels that would collide so dense clusters (e.g. Biden/Lincoln/Grant, Ford/Kennedy) never
 * paint over one another.
 */
export function computePlotLabelLayout(
  candidates: readonly LabelCandidateInput[],
  mode: PlotMode,
  bounds: PlotBounds,
  reservedBoxes: readonly LabelBox[] = [],
): ReadonlyMap<string, PlacedPlotLabel> {
  const charW = mode === 'scatter' ? 7.8 : 7.4;
  const labelH = mode === 'scatter' ? 16 : 15;
  const pad = 3;

  const sorted = [...candidates].sort(
    (a, b) => a.priority - b.priority || b.tieBreak - a.tieBreak || a.slug.localeCompare(b.slug),
  );

  const occupied: LabelBox[] = [...reservedBoxes];
  const placed = new Map<string, PlacedPlotLabel>();

  for (const item of sorted) {
    const offsets: readonly {
      readonly dx: number;
      readonly dy: number;
      readonly anchor: 'start' | 'middle' | 'end';
      readonly leader: boolean;
    }[] =
      mode === 'scatter'
        ? [
            { dx: 10, dy: 4, anchor: 'start', leader: false },
            { dx: -10, dy: 4, anchor: 'end', leader: false },
            { dx: 0, dy: -12, anchor: 'middle', leader: false },
            { dx: 0, dy: 19, anchor: 'middle', leader: false },
            { dx: 14, dy: -13, anchor: 'start', leader: true },
            { dx: 14, dy: 20, anchor: 'start', leader: true },
            { dx: -14, dy: -13, anchor: 'end', leader: true },
            { dx: -14, dy: 20, anchor: 'end', leader: true },
            { dx: 24, dy: -28, anchor: 'start', leader: true },
            { dx: 24, dy: 34, anchor: 'start', leader: true },
            { dx: 64, dy: -10, anchor: 'start', leader: true },
            { dx: 64, dy: 18, anchor: 'start', leader: true },
          ]
        : item.preferBelow
          ? [
              { dx: 0, dy: 19, anchor: 'middle', leader: false },
              { dx: 0, dy: -12, anchor: 'middle', leader: false },
              { dx: 10, dy: 20, anchor: 'start', leader: true },
              { dx: -10, dy: 20, anchor: 'end', leader: true },
              { dx: 0, dy: 34, anchor: 'middle', leader: true },
              { dx: 12, dy: -13, anchor: 'start', leader: true },
              { dx: -12, dy: -13, anchor: 'end', leader: true },
            ]
          : [
              { dx: 0, dy: -12, anchor: 'middle', leader: false },
              { dx: 0, dy: 19, anchor: 'middle', leader: false },
              { dx: 10, dy: -13, anchor: 'start', leader: true },
              { dx: -10, dy: -13, anchor: 'end', leader: true },
              { dx: 0, dy: -28, anchor: 'middle', leader: true },
              { dx: 12, dy: 20, anchor: 'start', leader: true },
              { dx: -12, dy: 20, anchor: 'end', leader: true },
            ];

    let chosen: PlacedPlotLabel | null = null;
    let fallback: { readonly label: PlacedPlotLabel; readonly penalty: number } | null = null;

    for (const off of offsets) {
      let x = item.cx + off.dx;
      let y = item.cy + off.dy;
      let box = measureLabelBox(x, y, off.anchor, item.text, charW, labelH);

      if (item.isActive) {
        if (box.x1 < bounds.minX) x += bounds.minX - box.x1;
        else if (box.x2 > bounds.maxX) x -= box.x2 - bounds.maxX;
        if (box.y1 < bounds.minY) y += bounds.minY - box.y1;
        else if (box.y2 > bounds.maxY) y -= box.y2 - bounds.maxY;
        box = measureLabelBox(x, y, off.anchor, item.text, charW, labelH);
      }

      if (!boxInBounds(box, bounds)) continue;

      const collides = occupied.some((occ) => boxesOverlap(box, occ, pad));
      if (!collides) {
        chosen = {
          slug: item.slug,
          text: item.text,
          x,
          y,
          textAnchor: off.anchor,
          leader: off.leader,
          box,
          isActive: item.isActive,
        };
        break;
      }

      if (item.isActive) {
        const penalty = occupied.reduce((sum, occ) => sum + boxOverlapArea(box, occ, pad), 0);
        if (!fallback || penalty < fallback.penalty) {
          fallback = {
            label: {
              slug: item.slug,
              text: item.text,
              x,
              y,
              textAnchor: off.anchor,
              leader: off.leader,
              box,
              isActive: item.isActive,
            },
            penalty,
          };
        }
      }
    }

    const finalLabel = chosen ?? (item.isActive ? (fallback?.label ?? null) : null);
    if (finalLabel) {
      placed.set(item.slug, finalLabel);
      occupied.push(finalLabel.box);
    }
  }

  return placed;
}

export function PresidentsVisualPlot({
  items,
  lens,
  selectedSlug,
  onSelect,
}: {
  readonly items: readonly PlotPresidentItem[];
  readonly lens: ScoringLens;
  readonly selectedSlug: string | null;
  readonly onSelect: (slug: string) => void;
}) {
  const [plotMode, setPlotMode] = useState<PlotMode>('scatter');
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);

  const points = useMemo(() => {
    return items
      .filter(
        (
          item,
        ): item is { entry: PresidentialContextEntry; scorecard: PresidentialScoreBreakdown } =>
          item.scorecard !== undefined,
      )
      .map((item) => {
        const view = selectScoreView(item.scorecard, lens);
        const year = extractLatestTermStart(item.entry.eraLabel, item.entry.termStart);
        const enslaved =
          item.scorecard.enslavementFlag === 'enslaved_in_office' ||
          item.scorecard.enslavementFlag === 'enslaved_before_office';
        return {
          slug: item.entry.slug,
          title: item.entry.title,
          shortName: lastName(item.entry.title),
          eraLabel: item.entry.eraLabel,
          year,
          netIndex: view.netIndex,
          advances: view.advances,
          harms: view.harms,
          maxPoints: view.maxPoints,
          bandTone: view.bandTone,
          bandLabel: view.bandLabel,
          documentedCount: item.scorecard.documentedCount,
          eraApplicableCount: item.scorecard.eraApplicableCount,
          enslaved,
          enslavementFlag: item.scorecard.enslavementFlag,
        };
      })
      .sort((a, b) => a.year - b.year);
  }, [items, lens]);

  const activeSlug = hoveredSlug ?? selectedSlug;

  const activePoint = useMemo(() => {
    return activeSlug ? (points.find((p) => p.slug === activeSlug) ?? null) : null;
  }, [activeSlug, points]);

  const isScatter = plotMode === 'scatter';
  const width = isScatter ? 640 : 960;
  const height = isScatter ? 440 : 430;
  const padLeft = isScatter ? 64 : 58;
  const padRight = isScatter ? 72 : 92;
  const padTop = 30;
  const padBottom = isScatter ? 58 : 46;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const minYear = 1785;
  const maxYear = 2030;
  const xForYear = (year: number) => padLeft + ((year - minYear) / (maxYear - minYear)) * plotW;
  const yForNet = (net: number) => padTop + ((100 - net) / 200) * plotH;

  const maxAxis = useMemo(() => {
    const peak = points.reduce((acc, p) => Math.max(acc, p.advances, p.harms), 10);
    return Math.ceil(peak / 5) * 5;
  }, [points]);
  const xForHarm = (harm: number) => padLeft + (harm / Math.max(maxAxis, 1)) * plotW;
  const yForAdv = (adv: number) => padTop + (1 - adv / Math.max(maxAxis, 1)) * plotH;

  const placedLabels = useMemo(() => {
    if (isScatter) {
      const parityX = xForHarm(maxAxis * 0.96);
      const parityY = yForAdv(maxAxis * 0.96) - 10;
      const parityBox = measureLabelBox(
        parityX,
        parityY,
        'end',
        'Equal advances and harms',
        7.4,
        16,
      );

      const candidates: LabelCandidateInput[] = [];
      for (const p of points) {
        const isActive = p.slug === selectedSlug || p.slug === hoveredSlug;
        const isLandmark = LANDMARK_SLUGS.has(p.slug);
        const isSecondary = (p.advances > 0 && p.harms > 0) || points.length <= 14;
        if (!isActive && !isLandmark && !isSecondary) continue;
        candidates.push({
          slug: p.slug,
          text: p.shortName,
          cx: xForHarm(p.harms),
          cy: yForAdv(p.advances),
          priority: isActive ? 0 : isLandmark ? 1 : 2,
          tieBreak: p.advances + p.harms,
          isActive,
        });
      }

      return computePlotLabelLayout(
        candidates,
        'scatter',
        {
          minX: padLeft + 2,
          maxX: width - 8,
          minY: 6,
          maxY: height - padBottom - 4,
        },
        [parityBox],
      );
    }

    const candidates: LabelCandidateInput[] = [];
    for (const p of points) {
      const isActive = p.slug === selectedSlug || p.slug === hoveredSlug;
      const isLandmark = LANDMARK_SLUGS.has(p.slug);
      const isSecondary = points.length <= 14;
      if (!isActive && !isLandmark && !isSecondary) continue;
      candidates.push({
        slug: p.slug,
        text: p.shortName,
        cx: xForYear(p.year),
        cy: yForNet(p.netIndex),
        priority: isActive ? 0 : isLandmark ? 1 : 2,
        tieBreak: Math.abs(p.netIndex),
        isActive,
        preferBelow: p.netIndex < 0,
      });
    }

    return computePlotLabelLayout(candidates, 'timeline', {
      minX: padLeft + 4,
      maxX: width - padRight - 4,
      minY: padTop + 18,
      maxY: height - padBottom - 4,
    });
  }, [
    isScatter,
    points,
    selectedSlug,
    hoveredSlug,
    maxAxis,
    padLeft,
    padRight,
    padTop,
    padBottom,
    width,
    height,
    plotW,
    plotH,
  ]);

  const orderedPoints = useMemo(() => {
    if (!activeSlug) return points;
    return [
      ...points.filter((p) => p.slug !== activeSlug),
      ...points.filter((p) => p.slug === activeSlug),
    ];
  }, [points, activeSlug]);

  const eraBands = [
    { label: 'Founding', start: 1789, end: 1861 },
    { label: 'Reconstruction', start: 1861, end: 1877 },
    { label: 'Jim Crow', start: 1877, end: 1933 },
    { label: 'Modern', start: 1933, end: 2029 },
  ];

  return (
    <section className="bs-pres-plot" aria-label="Visual plot of presidential impact scores">
      <div className="bs-pres-plot__head">
        <div>
          <h2 className="bs-pres-plot__title">
            {plotMode === 'timeline'
              ? 'Impact across U.S. history (1789 to present)'
              : 'Advances vs. harms (un-cancelled decomposition)'}
          </h2>
          <p className="bs-pres-plot__sub">
            {plotMode === 'timeline'
              ? `Showing ${points.length} presidents under the ${lens === 'structural' ? 'Structural Weight' : 'Equal Weight'} lens. Click any point to inspect sourced acts without leaving the chart.`
              : `Separates positive advances (vertical) from documented harms (horizontal) so mixed records never hide behind a near-zero net score.`}
          </p>
        </div>

        <div className="bs-pres-view-switch" role="group" aria-label="Plot mode">
          <button
            type="button"
            onClick={() => setPlotMode('timeline')}
            aria-pressed={plotMode === 'timeline'}
            className={`bs-pres-view-btn ${plotMode === 'timeline' ? 'bs-pres-view-btn--active' : ''}`}
          >
            Timeline
          </button>
          <button
            type="button"
            onClick={() => setPlotMode('scatter')}
            aria-pressed={plotMode === 'scatter'}
            className={`bs-pres-view-btn ${plotMode === 'scatter' ? 'bs-pres-view-btn--active' : ''}`}
          >
            Advances vs. Harms
          </button>
        </div>
      </div>

      {/* Live readout strip so hovering or selecting never requires floating tooltips that jump */}
      <div className="bs-pres-plot__readout" aria-live="polite">
        {activePoint ? (
          <>
            <strong>{activePoint.title}</strong>
            <span>({activePoint.eraLabel})</span>
            <span aria-hidden="true">·</span>
            <span className={`bs-pres-score-num--${activePoint.bandTone}`}>
              <strong>{formatSignedScore(activePoint.netIndex)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="bs-pres-split-adv">+{activePoint.advances} adv</span>
            {' / '}
            <span className="bs-pres-split-harm">-{activePoint.harms} harm</span>
            <span aria-hidden="true">·</span>
            <span>
              {activePoint.documentedCount}/{activePoint.eraApplicableCount} areas
            </span>
            {activePoint.enslaved ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="bs-pres-plot__enslave-note">
                  {activePoint.enslavementFlag === 'enslaved_in_office'
                    ? 'Enslaved people in office'
                    : 'Enslaved people prior to office'}
                </span>
              </>
            ) : null}
          </>
        ) : (
          <span>
            Hover or click any president marker to inspect their score and primary sources. Double
            ring marks presidents who enslaved people.
          </span>
        )}
      </div>

      <div className="bs-pres-plot__canvas-wrap">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className={`bs-pres-plot__svg ${isScatter ? 'bs-pres-plot__svg--scatter' : 'bs-pres-plot__svg--timeline'}`}
          role="img"
          aria-label={
            plotMode === 'timeline'
              ? 'Chronological diverging plot of presidential impact scores from 1789 to present'
              : 'Scatter plot of un-cancelled advances versus harms for U.S. presidents'
          }
        >
          {plotMode === 'timeline' ? (
            <>
              {/* Subtle alternating era bands */}
              {eraBands.map((band, index) => {
                const x1 = xForYear(band.start);
                const x2 = xForYear(band.end);
                return (
                  <g key={band.label}>
                    <rect
                      x={x1}
                      y={padTop}
                      width={Math.max(0, x2 - x1)}
                      height={plotH}
                      className={
                        index % 2 === 0 ? 'bs-pres-plot__band-even' : 'bs-pres-plot__band-odd'
                      }
                    />
                    <text
                      x={(x1 + x2) / 2}
                      y={padTop + 14}
                      textAnchor="middle"
                      className="bs-pres-plot__era-label"
                    >
                      {band.label}
                    </text>
                  </g>
                );
              })}

              {/* Horizontal grid lines */}
              {[-100, -50, 0, 50, 100].map((tick) => {
                const y = yForNet(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      x2={width - padRight}
                      y1={y}
                      y2={y}
                      className={tick === 0 ? 'bs-pres-plot__zero-line' : 'bs-pres-plot__grid-line'}
                    />
                    <text
                      x={padLeft - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="bs-pres-plot__axis-text"
                    >
                      {tick > 0 ? `+${tick}` : String(tick)}
                    </text>
                  </g>
                );
              })}

              {/* Decade X-axis ticks */}
              {[1800, 1840, 1880, 1920, 1960, 2000, 2025].map((year) => {
                const x = xForYear(year);
                return (
                  <g key={year}>
                    <line
                      x1={x}
                      x2={x}
                      y1={height - padBottom}
                      y2={height - padBottom + 6}
                      className="bs-pres-plot__tick"
                    />
                    <text
                      x={x}
                      y={height - padBottom + 20}
                      textAnchor="middle"
                      className="bs-pres-plot__axis-text"
                    >
                      {year}
                    </text>
                  </g>
                );
              })}

              {/* Diverging stems and clickable points */}
              {orderedPoints.map((p) => {
                const cx = xForYear(p.year);
                const cy = yForNet(p.netIndex);
                const y0 = yForNet(0);
                const isSelected = selectedSlug === p.slug;
                const isHovered = hoveredSlug === p.slug;
                const label = placedLabels.get(p.slug);
                const fill = toneFill(p.bandTone);

                return (
                  <g
                    key={p.slug}
                    className={`bs-pres-plot__point ${isSelected ? 'bs-pres-plot__point--selected' : ''}`}
                    tabIndex={0}
                    role="button"
                    aria-label={`${p.title} (${p.eraLabel}): score ${formatSignedScore(p.netIndex)}, +${p.advances} advances, -${p.harms} harms. Open evidence breakdown.`}
                    onClick={() => onSelect(p.slug)}
                    onMouseEnter={() => setHoveredSlug(p.slug)}
                    onMouseLeave={() => setHoveredSlug((cur) => (cur === p.slug ? null : cur))}
                    onFocus={() => setHoveredSlug(p.slug)}
                    onBlur={() => setHoveredSlug((cur) => (cur === p.slug ? null : cur))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelect(p.slug);
                      }
                    }}
                  >
                    <circle cx={cx} cy={cy} r={14} fill="transparent" />
                    <line
                      x1={cx}
                      x2={cx}
                      y1={y0}
                      y2={cy}
                      stroke={fill}
                      strokeWidth={isSelected || isHovered ? 2.5 : 1.5}
                      strokeOpacity={isSelected || isHovered ? 1 : 0.65}
                    />
                    {p.enslaved ? (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isSelected || isHovered ? 10 : 8}
                        fill="none"
                        stroke="var(--bs-mahogany, #8f2d24)"
                        strokeWidth={1.5}
                        strokeDasharray="2 2"
                      />
                    ) : null}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected || isHovered ? 6.5 : 4.8}
                      fill={fill}
                      stroke="var(--bs-folio-surface, #fbf8f2)"
                      strokeWidth={1.5}
                    />
                    {label ? (
                      <>
                        {label.leader ? (
                          <line
                            x1={cx}
                            y1={cy}
                            x2={leaderTarget(label, cy).x2}
                            y2={leaderTarget(label, cy).y2}
                            className="bs-pres-plot__leader"
                          />
                        ) : null}
                        {label.isActive ? (
                          <rect
                            x={label.box.x1 - 2}
                            y={label.box.y1 - 1}
                            width={label.box.x2 - label.box.x1 + 4}
                            height={label.box.y2 - label.box.y1 + 2}
                            rx={2}
                            className="bs-pres-plot__label-bg"
                          />
                        ) : null}
                        <text
                          x={label.x}
                          y={label.y}
                          textAnchor={label.textAnchor}
                          className={`bs-pres-plot__point-label ${
                            isSelected || isHovered ? 'bs-pres-plot__point-label--active' : ''
                          }`}
                        >
                          {label.text}
                        </text>
                      </>
                    ) : null}
                  </g>
                );
              })}
            </>
          ) : (
            <>
              {/* Scatter grid & parity diagonal */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const val = Math.round(maxAxis * frac);
                const x = xForHarm(val);
                const y = yForAdv(val);
                return (
                  <g key={frac}>
                    <line
                      x1={padLeft}
                      x2={width - padRight}
                      y1={y}
                      y2={y}
                      className="bs-pres-plot__grid-line"
                    />
                    <line
                      x1={x}
                      x2={x}
                      y1={padTop}
                      y2={height - padBottom}
                      className="bs-pres-plot__grid-line"
                    />
                    <text
                      x={padLeft - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="bs-pres-plot__axis-text"
                    >
                      +{val}
                    </text>
                    <text
                      x={x}
                      y={height - padBottom + 20}
                      textAnchor="middle"
                      className="bs-pres-plot__axis-text"
                    >
                      -{val}
                    </text>
                  </g>
                );
              })}

              {/* Parity diagonal: Advances = Harms */}
              <line
                x1={xForHarm(0)}
                y1={yForAdv(0)}
                x2={xForHarm(maxAxis)}
                y2={yForAdv(maxAxis)}
                className="bs-pres-plot__zero-line"
                strokeDasharray="4 4"
              />
              <text
                x={xForHarm(maxAxis * 0.96)}
                y={yForAdv(maxAxis * 0.96) - 10}
                textAnchor="end"
                className="bs-pres-plot__era-label"
              >
                Equal advances and harms
              </text>

              <text
                x={padLeft + plotW / 2}
                y={height - 12}
                textAnchor="middle"
                className="bs-pres-plot__axis-title"
              >
                Documented harms ({lens === 'structural' ? 'weighted pts' : 'raw pts'})
              </text>
              <text
                x={18}
                y={padTop + plotH / 2}
                textAnchor="middle"
                transform={`rotate(-90 18 ${padTop + plotH / 2})`}
                className="bs-pres-plot__axis-title"
              >
                Documented advances
              </text>

              {orderedPoints.map((p) => {
                const cx = xForHarm(p.harms);
                const cy = yForAdv(p.advances);
                const isSelected = selectedSlug === p.slug;
                const isHovered = hoveredSlug === p.slug;
                const label = placedLabels.get(p.slug);
                const fill = toneFill(p.bandTone);
                return (
                  <g
                    key={p.slug}
                    className={`bs-pres-plot__point ${isSelected ? 'bs-pres-plot__point--selected' : ''}`}
                    tabIndex={0}
                    role="button"
                    aria-label={`${p.title}: +${p.advances} advances, -${p.harms} harms, score ${formatSignedScore(p.netIndex)}. Open evidence breakdown.`}
                    onClick={() => onSelect(p.slug)}
                    onMouseEnter={() => setHoveredSlug(p.slug)}
                    onMouseLeave={() => setHoveredSlug((cur) => (cur === p.slug ? null : cur))}
                    onFocus={() => setHoveredSlug(p.slug)}
                    onBlur={() => setHoveredSlug((cur) => (cur === p.slug ? null : cur))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelect(p.slug);
                      }
                    }}
                  >
                    <circle cx={cx} cy={cy} r={14} fill="transparent" />
                    {p.enslaved ? (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isSelected || isHovered ? 10 : 8}
                        fill="none"
                        stroke="var(--bs-mahogany, #8f2d24)"
                        strokeWidth={1.5}
                        strokeDasharray="2 2"
                      />
                    ) : null}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected || isHovered ? 7 : 5.2}
                      fill={fill}
                      stroke="var(--bs-folio-surface, #fbf8f2)"
                      strokeWidth={1.5}
                    />
                    {label ? (
                      <>
                        {label.leader ? (
                          <line
                            x1={cx}
                            y1={cy}
                            x2={leaderTarget(label, cy).x2}
                            y2={leaderTarget(label, cy).y2}
                            className="bs-pres-plot__leader"
                          />
                        ) : null}
                        {label.isActive ? (
                          <rect
                            x={label.box.x1 - 2}
                            y={label.box.y1 - 1}
                            width={label.box.x2 - label.box.x1 + 4}
                            height={label.box.y2 - label.box.y1 + 2}
                            rx={2}
                            className="bs-pres-plot__label-bg"
                          />
                        ) : null}
                        <text
                          x={label.x}
                          y={label.y}
                          textAnchor={label.textAnchor}
                          className={`bs-pres-plot__point-label ${
                            isSelected || isHovered ? 'bs-pres-plot__point-label--active' : ''
                          }`}
                        >
                          {label.text}
                        </text>
                      </>
                    ) : null}
                  </g>
                );
              })}
            </>
          )}
        </svg>
      </div>
    </section>
  );
}
