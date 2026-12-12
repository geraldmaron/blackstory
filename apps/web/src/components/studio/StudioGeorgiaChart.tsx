'use client';

/**
 * Visual Georgia statewide demographic context figure (`D-05`, 2010 to 2020).
 * Renders honest diverging bars with Georgia highlighted, tabular numerals, and explicit scope caveat.
 */
import React from 'react';
import type { StudioRecordPayload } from './studio-data';

void React;

export type StudioGeorgiaChartProps = {
  readonly context: StudioRecordPayload['georgiaContext'];
  readonly variant: 'obsidian' | 'paper' | 'compact';
};

function formatSigned(n: number): string {
  const abs = Math.abs(n).toLocaleString('en-US');
  return n >= 0 ? `+${abs}` : `-${abs}`;
}

function formatPp(n: number): string {
  const abs = Math.abs(n).toFixed(2);
  return `${n >= 0 ? '+' : '-'}${abs} pp`;
}

export function StudioGeorgiaChart({ context, variant }: StudioGeorgiaChartProps) {
  const rows =
    variant === 'compact'
      ? [...context.rows.slice(0, 5), ...context.rows.slice(-2)]
      : [...context.rows.slice(0, 7), ...context.rows.slice(-3)];

  const maxAbs = Math.max(1, ...rows.map((r) => Math.abs(r.blackAbsoluteChange)));

  return (
    <figure className={`st-ga st-ga--${variant}`} aria-label={context.title}>
      <div className="st-ga__head">
        <div className="st-ga__lead">
          <span className="st-ga__scope">
            {context.figureId} · {context.scopeLabel}
          </span>
          <div className="st-ga__stat-row">
            <strong className="st-ga__numeral">{formatSigned(context.georgiaDelta)}</strong>
            <span className="st-ga__unit">
              Black residents in Georgia (2010 to 2020) · {formatPp(context.georgiaSharePp)} state
              share · Rank #{context.georgiaRank}
            </span>
          </div>
        </div>
      </div>

      <div
        className="st-ga__bars"
        role="list"
        aria-label="State Black population change, 2010 to 2020"
      >
        {rows.map((row) => {
          const pct = Math.max(4, Math.round((Math.abs(row.blackAbsoluteChange) / maxAbs) * 100));
          const isLoss = row.blackAbsoluteChange < 0;
          return (
            <div
              key={row.stateName}
              role="listitem"
              className={`st-ga__row ${row.isGeorgia ? 'st-ga__row--focus' : ''} ${
                isLoss ? 'st-ga__row--loss' : 'st-ga__row--gain'
              }`}
            >
              <span className="st-ga__state">{row.stateName}</span>
              <span className="st-ga__track" aria-hidden="true">
                <span className="st-ga__fill" style={{ width: `${pct}%` }} />
              </span>
              <span className="st-ga__val">{formatSigned(row.blackAbsoluteChange)}</span>
              <span className="st-ga__pp">{formatPp(row.shareChangePp)}</span>
            </div>
          );
        })}
      </div>

      <figcaption className="st-ga__foot">
        <span>{context.scopeNote}</span>
        <span className="st-ga__src">{context.sourceLabel}</span>
      </figcaption>
    </figure>
  );
}
