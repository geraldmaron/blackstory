'use client';

import React from 'react';
import {
  EXPLORER_DOMAIN_LABELS,
  type ExplorerSystemBucket,
  type ExplorerSystemComparison,
} from '../../app/data/explorer-types';
import type { FigureId } from './figures/figure-ids';
import { formatDataPageValue } from './chart-utils';

void React;

const BUCKET_META: readonly {
  readonly id: ExplorerSystemBucket;
  readonly title: string;
  readonly caption: string;
}[] = [
  {
    id: 'closing',
    title: 'Education and representation expanded sharply after 1965, after decades of exclusion',
    caption:
      'High school graduation nearly converged, while college attainment and Congressional seats climbed from deep mid-century barriers.',
  },
  {
    id: 'persistent',
    title: 'Wealth, homeownership, poverty, and life-span gaps persisted across generations',
    caption:
      'Even where absolute conditions improved, the distance between Black and White households stayed structurally wide.',
  },
  {
    id: 'acute',
    title:
      'Agricultural land ownership collapsed, and maternal/infant mortality gaps remain severe',
    caption:
      'Black farm operator holdings dropped 96% after 1920, and modern Black maternal and infant mortality remain more than double White rates.',
  },
];

const PEAK_CALLOUTS: Partial<Record<FigureId, { readonly value: number; readonly label: string }>> =
  {
    'D-28': { value: 925_708, label: '1920 peak: 925,708' },
    'D-31': { value: 8, label: '1875 peak: 8 (0 in 1901-1928)' },
  };

function normalizedPos(value: number, minVal: number, maxVal: number): number {
  const span = Math.max(0.001, maxVal - minVal);
  return 5 + ((value - minVal) / span) * 90;
}

export function DataStudioSystemLens({
  items,
  onInspectTrack,
}: {
  readonly items: readonly ExplorerSystemComparison[];
  readonly onInspectTrack: (figureId: FigureId) => void;
}) {
  return (
    <div className="bs-dx-system">
      <div className="bs-dx-system__legend" role="note" aria-label="Visual encoding key">
        <span className="bs-dx-system__key">
          <i className="bs-dx-system__key-dot bs-dx-system__dot--start" aria-hidden="true" />
          Earliest Black reading
        </span>
        <span className="bs-dx-system__key">
          <i className="bs-dx-system__key-line" aria-hidden="true" />
          Black change over time
        </span>
        <span className="bs-dx-system__key">
          <i className="bs-dx-system__key-dot bs-dx-system__dot--end" aria-hidden="true" />
          Latest Black reading
        </span>
        <span className="bs-dx-system__key">
          <i className="bs-dx-system__key-dot bs-dx-system__dot--comp" aria-hidden="true" />
          Latest White reading
        </span>
        <span className="bs-dx-system__key">
          <i className="bs-dx-system__key-gap" aria-hidden="true" />
          Remaining racial gap
        </span>
        <span className="bs-dx-system__key">
          <i className="bs-dx-system__key-peak" aria-hidden="true" />
          Historical peak
        </span>
      </div>

      {BUCKET_META.map((group) => {
        const groupItems = items.filter((item) => item.bucket === group.id);
        if (groupItems.length === 0) return null;

        return (
          <section key={group.id} className="bs-dx-system__band">
            <header className="bs-dx-system__band-head">
              <h3 className="bs-dx__panel-title">{group.title}</h3>
              <p className="bs-dx-system__band-sub">{group.caption}</p>
            </header>

            <ul className="bs-dx-system__rows">
              {groupItems.map((item) => {
                const peak = PEAK_CALLOUTS[item.figureId];
                const nums = [
                  item.startPrimary,
                  item.endPrimary,
                  ...(peak ? [peak.value] : []),
                  ...(typeof item.startComparison === 'number' ? [item.startComparison] : []),
                  ...(typeof item.endComparison === 'number' ? [item.endComparison] : []),
                ];
                const rawMin = Math.min(...nums);
                const rawMax = Math.max(...nums);
                const minScale = rawMin >= 0 ? 0 : rawMin * 1.05;
                const maxScale = rawMax === 0 ? 1 : rawMax * 1.06;

                const pStart = normalizedPos(item.startPrimary, minScale, maxScale);
                const pEnd = normalizedPos(item.endPrimary, minScale, maxScale);
                const pPeak = peak ? normalizedPos(peak.value, minScale, maxScale) : undefined;
                const cEnd =
                  typeof item.endComparison === 'number'
                    ? normalizedPos(item.endComparison, minScale, maxScale)
                    : undefined;

                const fmt = (v: number) => formatDataPageValue(v, item.unit);
                const hasComp =
                  typeof item.startComparison === 'number' &&
                  typeof item.endComparison === 'number';
                const startGap = hasComp
                  ? Number(Math.abs(item.startComparison! - item.startPrimary).toFixed(1))
                  : undefined;
                const endGap = hasComp
                  ? Number(Math.abs(item.endComparison! - item.endPrimary).toFixed(1))
                  : undefined;

                return (
                  <li key={item.figureId} className="bs-dx-system__row">
                    <div className="bs-dx-system__meta">
                      <span className="bs-dx__domain">{EXPLORER_DOMAIN_LABELS[item.domain]}</span>
                      <strong className="bs-dx-system__name">{item.label}</strong>
                      <span className="bs-dx-system__span">
                        {item.startYear} to {item.endYear}
                      </span>
                    </div>

                    <div className="bs-dx-system__plate">
                      <div className="bs-dx-system__rail" aria-hidden="true">
                        <span
                          className="bs-dx-system__segment"
                          style={{
                            left: `${Math.min(pStart, pEnd)}%`,
                            width: `${Math.max(1.5, Math.abs(pEnd - pStart))}%`,
                          }}
                        />
                        {cEnd !== undefined ? (
                          <span
                            className="bs-dx-system__gap-band"
                            style={{
                              left: `${Math.min(pEnd, cEnd)}%`,
                              width: `${Math.max(1, Math.abs(cEnd - pEnd))}%`,
                            }}
                          />
                        ) : null}
                        {pPeak !== undefined && peak ? (
                          <span
                            className="bs-dx-system__peak"
                            style={{ left: `${pPeak}%` }}
                            title={peak.label}
                          />
                        ) : null}
                        <span
                          className="bs-dx-system__dot bs-dx-system__dot--start"
                          style={{ left: `${pStart}%` }}
                          title={`${item.startYear}: ${fmt(item.startPrimary)}`}
                        />
                        <span
                          className="bs-dx-system__dot bs-dx-system__dot--end"
                          style={{ left: `${pEnd}%` }}
                          title={`${item.endYear}: ${fmt(item.endPrimary)}`}
                        />
                        {cEnd !== undefined && item.endComparison !== undefined ? (
                          <span
                            className="bs-dx-system__dot bs-dx-system__dot--comp"
                            style={{ left: `${cEnd}%` }}
                            title={`${item.comparisonLabel ?? 'White'} (${item.endYear}): ${fmt(item.endComparison)}`}
                          />
                        ) : null}
                      </div>

                      <div className="bs-dx-system__stats">
                        <span>
                          <em>{item.figureId === 'D-09' ? 'Ratio' : 'Black'}</em>{' '}
                          <strong>
                            {fmt(item.startPrimary)} to {fmt(item.endPrimary)}
                          </strong>
                        </span>
                        {hasComp && startGap !== undefined && endGap !== undefined ? (
                          <>
                            <span>
                              <em>White ({item.endYear})</em>{' '}
                              <strong>{fmt(item.endComparison!)}</strong>
                            </span>
                            <span className="bs-dx-system__gap-stat">
                              <em>Gap</em>{' '}
                              <strong>
                                {fmt(startGap)} to {fmt(endGap)}
                              </strong>
                            </span>
                          </>
                        ) : peak ? (
                          <span className="bs-dx-system__gap-stat">
                            <em>Arc</em> <strong>{peak.label}</strong>
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="bs-dx-system__actions">
                      <button
                        type="button"
                        className="bs-dx__pill"
                        onClick={() => onInspectTrack(item.figureId)}
                      >
                        Explore arc
                      </button>
                      <a href={`#${item.figureId}`} className="bs-dx__fig-link">
                        Figure {item.figureId}
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
