/**
 * The time rail `/law` and `/presidents` share: a hairline axis with year ticks, down the left of
 * the page from 64rem and across it below (time-rail.css). The page places its own marks, bands
 * and labels as children, each at a year through {@link railPlace}. It is a picture of where
 * entries fall in time, hidden from assistive tech: the rows beside it carry the same facts.
 */
import React, { type CSSProperties, type ReactNode } from 'react';
import { TimeRailLive, type RailPoint } from './TimeRailLive';
import './time-rail.css';

void React;

export type TimeRailScale = {
  readonly from: number;
  readonly to: number;
  /** A count of years (a position or a span) as a share of the axis. */
  readonly pct: (years: number) => string;
  readonly ticks: readonly number[];
};

/** An axis from the decade before `min` to the decade after `max`, with a tick every `step` years. */
export function timeRailScale(min: number, max: number, step = 20): TimeRailScale {
  const from = Math.floor((min - 1) / 10) * 10;
  const to = Math.ceil((max + 1) / 10) * 10;
  const ticks: number[] = [];
  for (let year = Math.ceil(from / step) * step; year <= to; year += step) ticks.push(year);
  return { from, to, ticks, pct: (years) => `${((years / (to - from)) * 100).toFixed(3)}%` };
}

/** `--at` (and `--span`, in years) for a piece placed on the rail. */
export function railPlace(scale: TimeRailScale, year: number, span?: number): CSSProperties {
  return {
    '--at': scale.pct(year - scale.from),
    ...(span === undefined ? {} : { '--span': scale.pct(span) }),
  } as CSSProperties;
}

export function TimeRail({
  scale,
  legend,
  live,
  children,
}: {
  readonly scale: TimeRailScale;
  /** Names shown as a key when the rail runs across the page; omit for none. */
  readonly legend?: readonly { readonly key: string; readonly label: string }[];
  /**
   * The rail's marks as entries, in the order the marks are drawn: the rail then follows the
   * reader down the list (TimeRailLive). Omit for a still rail.
   */
  readonly live?: readonly RailPoint[];
  readonly children?: ReactNode;
}) {
  return (
    <div className={live ? 'ds-law-axis ds-law-axis--live' : 'ds-law-axis'} aria-hidden="true">
      <div className="ds-law-axis__track">
        {live ? <TimeRailLive points={live} /> : null}
        {children}
        {scale.ticks.map((year) => (
          <span
            key={year}
            className={
              year % 40 === 0 ? 'ds-law-axis__tick' : 'ds-law-axis__tick ds-law-axis__tick--minor'
            }
            style={railPlace(scale, year)}
          >
            {year}
          </span>
        ))}
      </div>
      {legend ? (
        <ul className="ds-law-axis__legend">
          {legend.map((entry) => (
            <li key={entry.key}>{entry.label}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
