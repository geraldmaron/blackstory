'use client';

import Link from 'next/link';
import React, { useMemo, useState } from 'react';
import type { ExplorerStateRecord } from '../../app/data/explorer-types';

void React;

type PlaceMetric = 'shift2000' | 'shift2010' | 'vra' | 'books' | 'archive';

/** Standard 11x8 U.S. grid cartogram coordinates (col 0..10, row 0..7). */
const US_TILE_GRID: readonly {
  readonly code: string;
  readonly col: number;
  readonly row: number;
}[] = [
  { code: 'AK', col: 0, row: 0 },
  { code: 'ME', col: 10, row: 0 },
  { code: 'VT', col: 9, row: 1 },
  { code: 'NH', col: 10, row: 1 },
  { code: 'WA', col: 0, row: 2 },
  { code: 'ID', col: 1, row: 2 },
  { code: 'MT', col: 2, row: 2 },
  { code: 'ND', col: 3, row: 2 },
  { code: 'MN', col: 4, row: 2 },
  { code: 'WI', col: 5, row: 2 },
  { code: 'MI', col: 6, row: 2 },
  { code: 'NY', col: 8, row: 2 },
  { code: 'MA', col: 9, row: 2 },
  { code: 'RI', col: 10, row: 2 },
  { code: 'OR', col: 0, row: 3 },
  { code: 'NV', col: 1, row: 3 },
  { code: 'WY', col: 2, row: 3 },
  { code: 'SD', col: 3, row: 3 },
  { code: 'IA', col: 4, row: 3 },
  { code: 'IL', col: 5, row: 3 },
  { code: 'IN', col: 6, row: 3 },
  { code: 'OH', col: 7, row: 3 },
  { code: 'PA', col: 8, row: 3 },
  { code: 'NJ', col: 9, row: 3 },
  { code: 'CT', col: 10, row: 3 },
  { code: 'CA', col: 0, row: 4 },
  { code: 'UT', col: 1, row: 4 },
  { code: 'CO', col: 2, row: 4 },
  { code: 'NE', col: 3, row: 4 },
  { code: 'MO', col: 4, row: 4 },
  { code: 'KY', col: 5, row: 4 },
  { code: 'WV', col: 6, row: 4 },
  { code: 'VA', col: 7, row: 4 },
  { code: 'MD', col: 8, row: 4 },
  { code: 'DE', col: 9, row: 4 },
  { code: 'DC', col: 10, row: 4 },
  { code: 'AZ', col: 1, row: 5 },
  { code: 'NM', col: 2, row: 5 },
  { code: 'KS', col: 3, row: 5 },
  { code: 'AR', col: 4, row: 5 },
  { code: 'TN', col: 5, row: 5 },
  { code: 'NC', col: 6, row: 5 },
  { code: 'SC', col: 7, row: 5 },
  { code: 'OK', col: 3, row: 6 },
  { code: 'LA', col: 4, row: 6 },
  { code: 'MS', col: 5, row: 6 },
  { code: 'AL', col: 6, row: 6 },
  { code: 'GA', col: 7, row: 6 },
  { code: 'HI', col: 0, row: 7 },
  { code: 'TX', col: 3, row: 7 },
  { code: 'FL', col: 8, row: 7 },
];

type TileTier = 'empty' | 'neg1' | 'neg2' | 'neg3' | 't1' | 't2' | 't3' | 't4';

function metricValue(state: ExplorerStateRecord, metric: PlaceMetric): number | undefined {
  switch (metric) {
    case 'shift2000':
      return state.shift2000to2020;
    case 'shift2010':
      return state.shift2010to2020;
    case 'vra':
      return state.vraBefore !== undefined && state.vraAfter !== undefined
        ? Number((state.vraAfter - state.vraBefore).toFixed(1))
        : undefined;
    case 'books':
      return state.bookChallenges;
    case 'archive':
      return state.archiveCount;
  }
}

function formatMetricBadge(val: number | undefined, metric: PlaceMetric): string {
  if (val === undefined) return '';
  if (metric === 'archive' || metric === 'books') return String(val);
  return `${val >= 0 ? '+' : ''}${val.toFixed(1)}`;
}

/**
 * Perceptual tiering immune to single-jurisdiction outliers (e.g. D.C. -18.6 pp):
 * positive gains normalize against maxPos; declines step cleanly across -0.1..-0.9, -1.0..-2.9, <= -3.0.
 */
function tierForValue(val: number | undefined, maxPos: number, metric: PlaceMetric): TileTier {
  if (val === undefined) return 'empty';
  if (val === 0 && (metric === 'archive' || metric === 'books')) return 'empty';
  if (metric === 'shift2010' || metric === 'shift2000') {
    if (val <= -3) return 'neg3';
    if (val <= -1) return 'neg2';
    if (val < 0) return 'neg1';
    if (val === 0) return 'empty';
  }
  const norm = val / Math.max(0.5, maxPos);
  if (norm >= 0.72) return 't4';
  if (norm >= 0.45) return 't3';
  if (norm >= 0.22) return 't2';
  return 't1';
}

function buildPlaceFinding(
  metric: PlaceMetric,
  topGainers: readonly { readonly state: ExplorerStateRecord; readonly val: number }[],
  topDecliners: readonly { readonly state: ExplorerStateRecord; readonly val: number }[],
  topSingle: readonly { readonly state: ExplorerStateRecord; readonly val: number }[],
): string {
  const listPos = (
    items: readonly { readonly state: ExplorerStateRecord; readonly val: number }[],
  ) =>
    items
      .slice(0, 4)
      .map((item) => `${item.state.name} (+${item.val.toFixed(1)} pp)`)
      .join(', ');
  const listNeg = (
    items: readonly { readonly state: ExplorerStateRecord; readonly val: number }[],
  ) =>
    items
      .slice(0, 3)
      .map((item) => `${item.state.name} (${item.val.toFixed(1)} pp)`)
      .join(', ');
  const listNames = (
    items: readonly { readonly state: ExplorerStateRecord; readonly val: number }[],
  ) =>
    items
      .slice(0, 4)
      .map((item) => `${item.state.name} (${item.val})`)
      .join(', ');

  switch (metric) {
    case 'shift2000':
      return topGainers.length > 0 && topDecliners.length > 0
        ? `From 2000 to 2020, Black population share rose most in ${listPos(topGainers)}, while declining most in ${listNeg(topDecliners)}.`
        : 'Census change in Black population share by state, 2000 to 2020.';
    case 'shift2010':
      return topGainers.length > 0 && topDecliners.length > 0
        ? `From 2010 to 2020, Black population share rose most in ${listPos(topGainers)}, while declining most in ${listNeg(topDecliners)}.`
        : 'Census change in Black population share by state, 2010 to 2020.';
    case 'vra':
      return 'Nonwhite voter registration rose sharply across most of the ten Southern states tracked by the U.S. Commission on Civil Rights (1968) within two years of the 1965 Voting Rights Act, led by Mississippi (an estimated 6.7% to 59.8%, +53.1 pp; 41.1% unadjusted).';
    case 'books':
      return topSingle.length > 0
        ? `Reported book challenges in the PEN America and ALA catalogs (unique titles, not normalized per capita and subject to state reporting transparency) currently lead in ${listNames(topSingle)}.`
        : 'Reported challenges to Black-authored and Black-history books in the PEN America and ALA catalogs (unique titles; reflects reporting coverage as well as challenge activity).';
    case 'archive':
      return topSingle.length > 0
        ? `BlackStory catalog layer (not a federal agency series): current published records lead in ${listNames(topSingle)}. Lower counts reflect cataloging progress, not the absence of Black history.`
        : 'BlackStory catalog layer (not a federal agency series): reflects current published record density, not the absence of Black history.';
  }
}

export function DataStudioPlaceLens({
  states,
}: {
  readonly states: readonly ExplorerStateRecord[];
}) {
  const hasVra = useMemo(
    () => states.some((s) => s.vraBefore !== undefined && s.vraAfter !== undefined),
    [states],
  );
  const has2010 = useMemo(() => states.some((s) => s.shift2010to2020 !== undefined), [states]);
  const has2000 = useMemo(() => states.some((s) => s.shift2000to2020 !== undefined), [states]);

  const defaultMetric: PlaceMetric = has2000 ? 'shift2000' : 'books';
  const [metric, setMetric] = useState<PlaceMetric>(defaultMetric);
  const [selectedCode, setSelectedCode] = useState<string>(has2000 ? 'GA' : 'FL');

  const stateByCode = useMemo(() => new Map(states.map((s) => [s.code, s])), [states]);
  const selected = stateByCode.get(selectedCode) ?? states[0];

  const metrics: readonly { readonly id: PlaceMetric; readonly label: string }[] = [
    ...(has2000 ? [{ id: 'shift2000' as const, label: 'Share shift (2000-2020)' }] : []),
    ...(has2010 ? [{ id: 'shift2010' as const, label: 'Decade shift (2010-2020)' }] : []),
    ...(hasVra ? [{ id: 'vra' as const, label: '1965 VRA surge (10 states)' }] : []),
    { id: 'books', label: 'Challenged books' },
    { id: 'archive', label: 'Archive coverage' },
  ];

  const handleSelectMetric = (next: PlaceMetric) => {
    setMetric(next);
    if (next === 'vra') setSelectedCode('MS');
    else if (next === 'books') setSelectedCode('FL');
    else if (next === 'shift2000' || next === 'shift2010') setSelectedCode('GA');
  };

  const values = useMemo(
    () =>
      states
        .map((s) => ({ state: s, val: metricValue(s, metric) }))
        .filter(
          (item): item is { state: ExplorerStateRecord; val: number } => item.val !== undefined,
        ),
    [states, metric],
  );

  const maxPos = useMemo(
    () => values.reduce((top, item) => (item.val > top ? item.val : top), 1),
    [values],
  );
  const maxAbsShift = useMemo(
    () => values.reduce((top, item) => Math.max(top, Math.abs(item.val)), 1),
    [values],
  );
  const maxAbsShift2000 = useMemo(
    () =>
      states.reduce(
        (top, s) =>
          s.shift2000to2020 !== undefined ? Math.max(top, Math.abs(s.shift2000to2020)) : top,
        1,
      ),
    [states],
  );
  const maxAbsShift2010 = useMemo(
    () =>
      states.reduce(
        (top, s) =>
          s.shift2010to2020 !== undefined ? Math.max(top, Math.abs(s.shift2010to2020)) : top,
        1,
      ),
    [states],
  );
  const maxArchive = useMemo(
    () => states.reduce((top, s) => Math.max(top, s.archiveCount), 1),
    [states],
  );
  const maxBooks = useMemo(
    () => states.reduce((top, s) => Math.max(top, s.bookChallenges), 1),
    [states],
  );

  const topGainers = useMemo(
    () =>
      [...values]
        .filter((v) => v.val > 0)
        .sort((a, b) => b.val - a.val || a.state.name.localeCompare(b.state.name))
        .slice(0, 6),
    [values],
  );

  const topDecliners = useMemo(
    () =>
      [...values]
        .filter((v) => v.val < 0)
        .sort((a, b) => a.val - b.val || a.state.name.localeCompare(b.state.name))
        .slice(0, 6),
    [values],
  );

  const topSingle = useMemo(
    () =>
      [...values]
        .sort((a, b) => b.val - a.val || a.state.name.localeCompare(b.state.name))
        .slice(0, 10),
    [values],
  );

  const vraRows = useMemo(
    () =>
      states
        .filter((s) => s.vraBefore !== undefined && s.vraAfter !== undefined)
        .sort((a, b) => (a.vraBefore ?? 0) - (b.vraBefore ?? 0)),
    [states],
  );

  const isDiverging = metric === 'shift2000' || metric === 'shift2010';

  return (
    <div className="bs-dx-place">
      <div className="bs-dx-place__bar" role="group" aria-label="State comparison dataset">
        {metrics.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={metric === m.id}
            className={metric === m.id ? 'bs-dx__pill bs-dx__pill--active' : 'bs-dx__pill'}
            onClick={() => handleSelectMetric(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <p className="bs-dx__takeaway">
        {buildPlaceFinding(metric, topGainers, topDecliners, topSingle)}
      </p>

      <div className="bs-dx-place__grid">
        {metric === 'vra' && vraRows.length > 0 ? (
          <div className="bs-dx-place__map-panel">
            <div className="bs-dx-place__panel-head">
              <h3 className="bs-dx__panel-title">
                Ten Southern states covered in the 1968 USCCR registration report
              </h3>
              <div className="bs-dx-map__scale">
                <span className="bs-dx-vra-key bs-dx-vra-key--before" />
                <span>Before Act (1962-1964)</span>
                <span className="bs-dx-vra-key bs-dx-vra-key--after" />
                <span>After Act (1966-1967)</span>
              </div>
            </div>
            <ul
              className="bs-dx-vra-exhibit"
              aria-label="1965 Voting Rights Act voter registration jump"
            >
              {vraRows.map((row) => {
                const before = row.vraBefore ?? 0;
                const after = row.vraAfter ?? 0;
                const gain = Number((after - before).toFixed(1));
                const isSelected = row.code === selected?.code;
                return (
                  <li key={row.code}>
                    <button
                      type="button"
                      className={
                        isSelected ? 'bs-dx-vra-row bs-dx-vra-row--active' : 'bs-dx-vra-row'
                      }
                      onClick={() => setSelectedCode(row.code)}
                    >
                      <span className="bs-dx-vra-state">
                        <strong>{row.name}</strong>
                        <small>+{gain} pp</small>
                      </span>
                      <span className="bs-dx-vra-rail" aria-hidden="true">
                        <span
                          className="bs-dx-vra-span"
                          style={{ left: `${before}%`, width: `${Math.max(1.5, after - before)}%` }}
                        />
                        <span
                          className="bs-dx-vra-dot bs-dx-vra-dot--before"
                          style={{ left: `${before}%` }}
                        />
                        <span
                          className="bs-dx-vra-dot bs-dx-vra-dot--after"
                          style={{ left: `${after}%` }}
                        />
                      </span>
                      <span className="bs-dx-vra-nums">
                        {before}% to <strong>{after}%</strong>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <div className="bs-dx-place__map-panel">
            <div className="bs-dx-place__panel-head">
              <h3 className="bs-dx__panel-title">50 states and District of Columbia</h3>
              <div className="bs-dx-map__scale" aria-hidden="true">
                {isDiverging ? (
                  <>
                    <span className="bs-dx-map__swatch bs-dx-map__tile--neg3" />
                    <span className="bs-dx-map__swatch bs-dx-map__tile--neg2" />
                    <span className="bs-dx-map__swatch bs-dx-map__tile--neg1" />
                    <span>Declined (-pp)</span>
                    <span className="bs-dx-map__swatch bs-dx-map__tile--t1" />
                    <span className="bs-dx-map__swatch bs-dx-map__tile--t2" />
                    <span className="bs-dx-map__swatch bs-dx-map__tile--t3" />
                    <span className="bs-dx-map__swatch bs-dx-map__tile--t4" />
                    <span>Gained (+pp)</span>
                  </>
                ) : (
                  <>
                    <span>Lower</span>
                    <span className="bs-dx-map__swatch bs-dx-map__tile--t1" />
                    <span className="bs-dx-map__swatch bs-dx-map__tile--t2" />
                    <span className="bs-dx-map__swatch bs-dx-map__tile--t3" />
                    <span className="bs-dx-map__swatch bs-dx-map__tile--t4" />
                    <span>Higher</span>
                  </>
                )}
              </div>
            </div>

            <div className="bs-dx-map" role="grid" aria-label="United States grid cartogram">
              {US_TILE_GRID.map((cell) => {
                const state = stateByCode.get(cell.code);
                const val = state ? metricValue(state, metric) : undefined;
                const tier = tierForValue(val, maxPos, metric);
                const isSelected = cell.code === selected?.code;
                return (
                  <button
                    key={cell.code}
                    type="button"
                    style={{ gridColumn: cell.col + 1, gridRow: cell.row + 1 }}
                    aria-pressed={isSelected}
                    title={
                      state
                        ? `${state.name}: ${formatMetricBadge(val, metric) || 'n/a'}`
                        : cell.code
                    }
                    className={`bs-dx-map__tile bs-dx-map__tile--${tier}${isSelected ? ' bs-dx-map__tile--selected' : ''}`}
                    onClick={() => setSelectedCode(cell.code)}
                  >
                    <span className="bs-dx-map__code">{cell.code}</span>
                    <span className="bs-dx-map__val">{formatMetricBadge(val, metric)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <aside className="bs-dx-place__detail" aria-live="polite">
          {selected ? (
            <div className="bs-dx-place__profile">
              <div className="bs-dx-place__profile-head">
                <span className="bs-dx__domain">{selected.code}</span>
                <h3 className="bs-dx__panel-title">{selected.name}</h3>
              </div>

              <div className="bs-dx-place__meters">
                {selected.shift2000to2020 !== undefined ? (
                  <div className="bs-dx-meter">
                    <div className="bs-dx-meter__head">
                      <span>Black share shift (2000-2020)</span>
                      <strong>
                        {selected.shift2000to2020 >= 0 ? '+' : ''}
                        {selected.shift2000to2020.toFixed(1)} pp
                      </strong>
                    </div>
                    <div className="bs-dx-meter__track">
                      <span
                        className={
                          selected.shift2000to2020 >= 0
                            ? 'bs-dx-meter__fill bs-dx-meter__fill--pos'
                            : 'bs-dx-meter__fill bs-dx-meter__fill--neg'
                        }
                        style={{
                          width: `${Math.min(100, (Math.abs(selected.shift2000to2020) / maxAbsShift2000) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : null}

                {selected.shift2010to2020 !== undefined ? (
                  <div className="bs-dx-meter">
                    <div className="bs-dx-meter__head">
                      <span>Black share shift (2010-2020)</span>
                      <strong>
                        {selected.shift2010to2020 >= 0 ? '+' : ''}
                        {selected.shift2010to2020.toFixed(1)} pp
                      </strong>
                    </div>
                    <div className="bs-dx-meter__track">
                      <span
                        className={
                          selected.shift2010to2020 >= 0
                            ? 'bs-dx-meter__fill bs-dx-meter__fill--pos'
                            : 'bs-dx-meter__fill bs-dx-meter__fill--neg'
                        }
                        style={{
                          width: `${Math.min(100, (Math.abs(selected.shift2010to2020) / maxAbsShift2010) * 100)}%`,
                        }}
                      />
                    </div>
                    <a href="#D-05" className="bs-dx-meter__link">
                      Figure D-05 (largest 2010-2020 movers)
                    </a>
                  </div>
                ) : null}

                {selected.vraBefore !== undefined && selected.vraAfter !== undefined ? (
                  <div className="bs-dx-meter">
                    <div className="bs-dx-meter__head">
                      <span>1965 VRA voter registration</span>
                      <strong>
                        {selected.vraBefore}% to {selected.vraAfter}%
                      </strong>
                    </div>
                    <div className="bs-dx-meter__track">
                      <span
                        className="bs-dx-meter__fill bs-dx-meter__fill--pos"
                        style={{ width: `${selected.vraAfter}%` }}
                      />
                    </div>
                    <a href="#D-25" className="bs-dx-meter__link">
                      Figure D-25
                    </a>
                  </div>
                ) : null}

                <div className="bs-dx-meter">
                  <div className="bs-dx-meter__head">
                    <span>Challenged book titles (PEN / ALA)</span>
                    <strong>{selected.bookChallenges}</strong>
                  </div>
                  <div className="bs-dx-meter__track">
                    <span
                      className="bs-dx-meter__fill bs-dx-meter__fill--ink"
                      style={{
                        width: `${Math.min(100, (selected.bookChallenges / maxBooks) * 100)}%`,
                      }}
                    />
                  </div>
                  <Link href="/books" className="bs-dx-meter__link">
                    Open book bans
                  </Link>
                </div>

                <div className="bs-dx-meter">
                  <div className="bs-dx-meter__head">
                    <span>BlackStory cataloged records</span>
                    <strong>{selected.archiveCount}</strong>
                  </div>
                  <div className="bs-dx-meter__track">
                    <span
                      className="bs-dx-meter__fill bs-dx-meter__fill--pos"
                      style={{
                        width: `${Math.min(100, (selected.archiveCount / maxArchive) * 100)}%`,
                      }}
                    />
                  </div>
                  <Link
                    href={`/records?q=${encodeURIComponent(selected.name)}`}
                    className="bs-dx-meter__link"
                  >
                    Browse {selected.code} records
                  </Link>
                </div>
              </div>
            </div>
          ) : null}

          {metric !== 'vra' ? (
            <div className="bs-dx-place__ranking">
              {isDiverging ? (
                <div className="bs-dx-rank-split">
                  <div>
                    <h4 className="bs-dx__subhead">Largest gains (+pp)</h4>
                    <ol className="bs-dx-rank-list">
                      {topGainers.map((item) => (
                        <li key={item.state.code}>
                          <button
                            type="button"
                            className={
                              item.state.code === selected?.code
                                ? 'bs-dx-rank-btn bs-dx-rank-btn--active'
                                : 'bs-dx-rank-btn'
                            }
                            onClick={() => setSelectedCode(item.state.code)}
                          >
                            <span>{item.state.name}</span>
                            <span className="bs-dx-rank-bar" aria-hidden="true">
                              <span
                                style={{
                                  width: `${Math.min(100, (item.val / maxAbsShift) * 100)}%`,
                                }}
                              />
                            </span>
                            <span className="bs-dx-rank-val">+{item.val.toFixed(1)}</span>
                          </button>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <h4 className="bs-dx__subhead">Largest declines (-pp)</h4>
                    <ol className="bs-dx-rank-list">
                      {topDecliners.map((item) => (
                        <li key={item.state.code}>
                          <button
                            type="button"
                            className={
                              item.state.code === selected?.code
                                ? 'bs-dx-rank-btn bs-dx-rank-btn--active'
                                : 'bs-dx-rank-btn'
                            }
                            onClick={() => setSelectedCode(item.state.code)}
                          >
                            <span>{item.state.name}</span>
                            <span className="bs-dx-rank-bar bs-dx-rank-bar--neg" aria-hidden="true">
                              <span
                                style={{
                                  width: `${Math.min(100, (Math.abs(item.val) / maxAbsShift) * 100)}%`,
                                }}
                              />
                            </span>
                            <span className="bs-dx-rank-val">{item.val.toFixed(1)}</span>
                          </button>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              ) : (
                <>
                  <h4 className="bs-dx__subhead">
                    {metric === 'books'
                      ? 'States with most challenged titles'
                      : 'Highest BlackStory catalog density'}
                  </h4>
                  <ol className="bs-dx-rank-list">
                    {topSingle.map((item) => (
                      <li key={item.state.code}>
                        <button
                          type="button"
                          className={
                            item.state.code === selected?.code
                              ? 'bs-dx-rank-btn bs-dx-rank-btn--active'
                              : 'bs-dx-rank-btn'
                          }
                          onClick={() => setSelectedCode(item.state.code)}
                        >
                          <span>{item.state.name}</span>
                          <span className="bs-dx-rank-bar" aria-hidden="true">
                            <span
                              style={{
                                width: `${Math.min(100, (Math.abs(item.val) / maxPos) * 100)}%`,
                              }}
                            />
                          </span>
                          <span className="bs-dx-rank-val">
                            {formatMetricBadge(item.val, metric)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
