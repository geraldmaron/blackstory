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
    title:
      'Where legal doors opened, Black Americans closed steep school and ballot gaps within a generation',
    caption:
      'Once desegregation orders, Title VI, and the 1965 Voting Rights Act dismantled Jim Crow barriers, Black high school completion climbed from 7.7% to 91.3%, college degrees rose 22-fold, and Congressional seats rebuilt from zero (1901 to 1929) to 71.',
  },
  {
    id: 'persistent',
    title: 'Where home equity and wealth compound across generations, wide racial gaps held fast',
    caption:
      'Even after poverty and life-expectancy gaps narrowed substantially from mid-century levels, FHA-era housing exclusion and unequal credit left a 29.6-point homeownership gap and a 9.1x median family wealth gap ($332.1k vs. $36.4k) in 2025.',
  },
  {
    id: 'acute',
    title: 'Where land loss, medical risk, and prison exposure hit Black families hardest',
    caption:
      'Black principal farm operators fell from 14.4% of U.S. farms in 1920 (925,708) to 1.0% by 1997 (18,451; 41,807 Black-alone producers or 1.2% on the expanded 2022 producer basis); Black maternal and infant mortality remain 2.3x to 3.5x White rates, and Black adults remained imprisoned at 5.3x the White rate in 2023 despite a 33% drop since 2013.',
  },
];

const PEAK_CALLOUTS: Partial<Record<FigureId, { readonly value: number; readonly label: string }>> =
  {
    'D-28': { value: 925_708, label: '1920 peak: 925,708 (2022 uses new producer basis)' },
    'D-31': { value: 8, label: '1875 peak: 8 (0 seats 1901-1929)' },
  };

function formatGapDelta(gap: number, unit: ExplorerSystemComparison['unit']): string {
  if (unit === 'percent') return `${Number(gap.toFixed(1))} pp`;
  return formatDataPageValue(Number(gap.toFixed(1)), unit);
}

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
                const hasEndComp = typeof item.endComparison === 'number';
                const hasStartComp = typeof item.startComparison === 'number';
                const pairedStartDiffers =
                  item.startComparisonYear !== undefined &&
                  item.startComparisonYear !== item.startYear;
                const startGap =
                  hasStartComp && !pairedStartDiffers
                    ? Number(Math.abs(item.startComparison! - item.startPrimary).toFixed(1))
                    : undefined;
                const endGap = hasEndComp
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
                            {item.figureId === 'D-28' ? ' (new basis)' : ''}
                          </strong>
                        </span>
                        {hasEndComp && endGap !== undefined ? (
                          <>
                            <span>
                              <em>White ({item.endYear})</em>{' '}
                              <strong>{fmt(item.endComparison!)}</strong>
                            </span>
                            <span className="bs-dx-system__gap-stat">
                              <em>{startGap !== undefined ? 'Gap' : `Gap (${item.endYear})`}</em>{' '}
                              <strong>
                                {startGap !== undefined
                                  ? `${formatGapDelta(startGap, item.unit)} to ${formatGapDelta(endGap, item.unit)}`
                                  : formatGapDelta(endGap, item.unit)}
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
