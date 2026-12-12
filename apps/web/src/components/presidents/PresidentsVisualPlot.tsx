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

void React;

export type PlotPresidentItem = {
  readonly entry: PresidentialContextEntry;
  readonly scorecard?: PresidentialScoreBreakdown | undefined;
};

type PlotMode = 'timeline' | 'scatter';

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
  const [plotMode, setPlotMode] = useState<PlotMode>('timeline');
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

  const activePoint = useMemo(() => {
    const target = hoveredSlug ?? selectedSlug;
    return target ? (points.find((p) => p.slug === target) ?? null) : null;
  }, [hoveredSlug, selectedSlug, points]);

  const width = 960;
  const height = 430;
  const padLeft = 58;
  const padRight = 92;
  const padTop = 30;
  const padBottom = 46;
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
          className="bs-pres-plot__svg"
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
              {points.map((p) => {
                const cx = xForYear(p.year);
                const cy = yForNet(p.netIndex);
                const y0 = yForNet(0);
                const isSelected = selectedSlug === p.slug;
                const isHovered = hoveredSlug === p.slug;
                const showLabel =
                  isSelected || isHovered || LANDMARK_SLUGS.has(p.slug) || points.length <= 14;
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
                    {showLabel ? (
                      <text
                        x={Math.max(padLeft + 34, Math.min(width - padRight - 34, cx))}
                        y={p.netIndex >= 0 ? cy - 11 : cy + 18}
                        textAnchor="middle"
                        className={`bs-pres-plot__point-label ${
                          isSelected || isHovered ? 'bs-pres-plot__point-label--active' : ''
                        }`}
                      >
                        {p.shortName}
                      </text>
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
                x={xForHarm(maxAxis * 0.72)}
                y={yForAdv(maxAxis * 0.72) - 8}
                className="bs-pres-plot__era-label"
              >
                Equal advances and harms
              </text>

              <text
                x={width / 2}
                y={height - 8}
                textAnchor="middle"
                className="bs-pres-plot__axis-title"
              >
                Documented harms ({lens === 'structural' ? 'weighted points' : 'raw points'})
              </text>
              <text
                x={16}
                y={height / 2}
                textAnchor="middle"
                transform={`rotate(-90 16 ${height / 2})`}
                className="bs-pres-plot__axis-title"
              >
                Documented advances
              </text>

              {points.map((p) => {
                const cx = xForHarm(p.harms);
                const cy = yForAdv(p.advances);
                const isSelected = selectedSlug === p.slug;
                const isHovered = hoveredSlug === p.slug;
                const showLabel =
                  isSelected ||
                  isHovered ||
                  (p.advances > 0 && p.harms > 0) ||
                  LANDMARK_SLUGS.has(p.slug);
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
                    {showLabel ? (
                      <text
                        x={cx > width - padRight - 80 ? cx - 9 : cx + 9}
                        y={cy + 4}
                        textAnchor={cx > width - padRight - 80 ? 'end' : 'start'}
                        className={`bs-pres-plot__point-label ${
                          isSelected || isHovered ? 'bs-pres-plot__point-label--active' : ''
                        }`}
                      >
                        {p.shortName}
                      </text>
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
