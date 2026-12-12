'use client';

/**
 * Interactive US coverage figure for `/about`: a real Albers USA choropleth map paired with a
 * ranked state ledger (`Most covered`, `Fewest records`, `All 51`).
 *
 * Every state links directly to `/archive?state=<POSTAL>`, hovering either surface highlights the
 * other, and the summary honestly reports both the highest-coverage states and states with zero
 * records yet. Server-renders cleanly without JS; hydration adds hover sync and tab switching.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { US_STATE_SHAPES } from './us-states-paths';

void React;

export type StateCount = {
  readonly postal: string;
  readonly name: string;
  readonly count: number;
};

const STEPS = 5;

/** 0 for no records, else 1..STEPS by the count's place between 1 and the largest on a log scale. */
export function shadeStep(count: number, max: number): number {
  if (count <= 0) return 0;
  if (max <= 1) return STEPS;
  return Math.min(STEPS, 1 + Math.floor((Math.log(count) / Math.log(max)) * (STEPS - 1) + 1e-9));
}

const n = (value: number) => value.toLocaleString('en-US');

function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

type LedgerTab = 'top' | 'fewest' | 'all';

export function RecordsByState({
  states,
  totalRecords,
}: {
  readonly states: readonly StateCount[];
  readonly totalRecords: number;
}) {
  const [tab, setTab] = useState<LedgerTab>('top');
  const [activePostal, setActivePostal] = useState<string | null>(null);

  const byPostal = new Map(states.map((state) => [state.postal, state]));
  const allEntries: StateCount[] = US_STATE_SHAPES.map((shape) => ({
    postal: shape.postal,
    name: byPostal.get(shape.postal)?.name ?? shape.name,
    count: byPostal.get(shape.postal)?.count ?? 0,
  }));

  const max = allEntries.reduce((top, state) => Math.max(top, state.count), 0);
  const located = allEntries.reduce((sum, state) => sum + state.count, 0);
  const byCountDesc = [...allEntries].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );
  const byCountAsc = [...allEntries].sort(
    (a, b) => a.count - b.count || a.name.localeCompare(b.name),
  );
  const byNameAsc = [...allEntries].sort((a, b) => a.name.localeCompare(b.name));

  const topThree = byCountDesc.slice(0, 3);
  const withRecords = allEntries.filter((state) => state.count > 0 && state.postal !== 'DC').length;
  const dcCount = byPostal.get('DC')?.count ?? 0;
  const dc = dcCount > 0;
  const emptyStates = allEntries.filter((state) => state.count === 0);

  const ledgerRows =
    tab === 'top'
      ? byCountDesc.slice(0, 10)
      : tab === 'fewest'
        ? byCountAsc.slice(0, 10)
        : byNameAsc;

  const activeState = activePostal
    ? (allEntries.find((s) => s.postal === activePostal) ?? null)
    : null;
  const dcStep = shadeStep(dcCount, max);

  return (
    <figure className="ds-about-coverage" aria-label="Published records by state">
      <div className="ds-about-coverage__head">
        <figcaption className="ds-about-coverage__title">
          The most records sit in {listNames(topThree.map((state) => state.name))}.
        </figcaption>
        <dl className="ds-about-coverage__stats">
          <div className="ds-about-coverage__stat">
            <dt>Published records</dt>
            <dd>{n(totalRecords)}</dd>
          </div>
          <div className="ds-about-coverage__stat">
            <dt>States represented</dt>
            <dd>
              {withRecords}
              {dc ? ' + DC' : ''}
            </dd>
          </div>
          <div className="ds-about-coverage__stat">
            <dt>{emptyStates.length === 1 ? 'No records yet' : 'States with 0'}</dt>
            <dd>{emptyStates.length === 1 ? emptyStates[0]?.name : n(emptyStates.length)}</dd>
          </div>
        </dl>
      </div>

      <div className="ds-about-coverage__body">
        <div className="ds-about-coverage__map-pane">
          <svg
            className="ds-about-coverage__svg"
            viewBox="15 20 875 545"
            role="img"
            aria-label={`United States map showing ${n(totalRecords)} published records across ${withRecords} states${dc ? ' and DC' : ''}`}
          >
            <g className="ds-about-coverage__states">
              {US_STATE_SHAPES.filter((shape) => shape.postal !== 'DC').map((shape) => {
                const entry = byPostal.get(shape.postal);
                const count = entry?.count ?? 0;
                const name = entry?.name ?? shape.name;
                const step = shadeStep(count, max);
                const isActive = activePostal === shape.postal;
                return (
                  <Link
                    key={shape.postal}
                    href={`/archive?state=${shape.postal}`}
                    className="ds-about-coverage__state-link"
                    aria-label={`${name}, ${n(count)} ${count === 1 ? 'record' : 'records'}`}
                    onMouseEnter={() => setActivePostal(shape.postal)}
                    onMouseLeave={() => setActivePostal(null)}
                    onFocus={() => setActivePostal(shape.postal)}
                    onBlur={() => setActivePostal(null)}
                  >
                    <path
                      d={shape.d}
                      className="ds-about-coverage__state-path"
                      data-step={step}
                      data-active={isActive ? 'true' : undefined}
                    >
                      <title>{`${name}: ${n(count)} ${count === 1 ? 'record' : 'records'}`}</title>
                    </path>
                  </Link>
                );
              })}
            </g>

            {/* DC inset callout: geographically tiny on a national map, yet highest in record count. */}
            <g className="ds-about-coverage__dc">
              <line
                x1="752"
                y1="238"
                x2="808"
                y2="262"
                className="ds-about-coverage__dc-leader"
                aria-hidden="true"
              />
              <Link
                href="/archive?state=DC"
                className="ds-about-coverage__state-link"
                aria-label={`District of Columbia, ${n(dcCount)} ${dcCount === 1 ? 'record' : 'records'}`}
                onMouseEnter={() => setActivePostal('DC')}
                onMouseLeave={() => setActivePostal(null)}
                onFocus={() => setActivePostal('DC')}
                onBlur={() => setActivePostal(null)}
              >
                <rect
                  x="808"
                  y="248"
                  width="68"
                  height="30"
                  rx="2"
                  className="ds-about-coverage__dc-box"
                  data-step={dcStep}
                  data-active={activePostal === 'DC' ? 'true' : undefined}
                />
                <text
                  x="842"
                  y="267"
                  textAnchor="middle"
                  className="ds-about-coverage__dc-label"
                  data-step={dcStep}
                >
                  {`DC · ${n(dcCount)}`}
                </text>
                <title>{`District of Columbia: ${n(dcCount)} ${dcCount === 1 ? 'record' : 'records'}`}</title>
              </Link>
            </g>
          </svg>

          <div className="ds-about-coverage__map-bar">
            <p className="ds-about-coverage__readout" aria-live="polite">
              {activeState ? (
                <>
                  <strong>{activeState.name}</strong>
                  {' · '}
                  {n(activeState.count)} {activeState.count === 1 ? 'record' : 'records'}
                </>
              ) : (
                'Select any state on the map or list to browse its records.'
              )}
            </p>
            <p className="ds-about-coverage__legend" aria-hidden="true">
              <span>0</span>
              <span className="ds-about-coverage__swatch" data-step="0" />
              {Array.from({ length: STEPS }, (_, index) => (
                <span key={index} className="ds-about-coverage__swatch" data-step={index + 1} />
              ))}
              <span>{n(max)}</span>
            </p>
          </div>
        </div>

        <div className="ds-about-coverage__ledger">
          <div className="ds-about-coverage__tabs" role="tablist" aria-label="State list view">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'top'}
              className="ds-about-coverage__tab"
              onClick={() => setTab('top')}
            >
              Most covered
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'fewest'}
              className="ds-about-coverage__tab"
              onClick={() => setTab('fewest')}
            >
              Fewest records
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'all'}
              className="ds-about-coverage__tab"
              onClick={() => setTab('all')}
            >
              All 51
            </button>
          </div>

          <ol
            className="ds-about-coverage__rows"
            data-scrollable={tab === 'all' ? 'true' : undefined}
          >
            {ledgerRows.map((state) => {
              const pct =
                max > 0
                  ? Math.max(state.count > 0 ? 3 : 0, Math.round((state.count / max) * 100))
                  : 0;
              const isActive = activePostal === state.postal;
              return (
                <li key={state.postal} className="ds-about-coverage__row">
                  <Link
                    href={`/archive?state=${state.postal}`}
                    className="ds-about-coverage__row-link"
                    data-active={isActive ? 'true' : undefined}
                    onMouseEnter={() => setActivePostal(state.postal)}
                    onMouseLeave={() => setActivePostal(null)}
                    onFocus={() => setActivePostal(state.postal)}
                    onBlur={() => setActivePostal(null)}
                  >
                    <span className="ds-about-coverage__row-name">{state.name}</span>
                    <span className="ds-about-coverage__row-bar" aria-hidden="true">
                      <span className="ds-about-coverage__row-fill" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="ds-about-coverage__row-count">{n(state.count)}</span>
                  </Link>
                </li>
              );
            })}
          </ol>

          {tab === 'fewest' ? (
            <p className="ds-about-coverage__gap-cta">
              Sparse states reflect unresearched paper, not empty history.{' '}
              <Link href="/submit">Submit a lead</Link>.
            </p>
          ) : null}
        </div>
      </div>

      <p className="ds-about-coverage__note">
        {n(totalRecords)} published records in {withRecords} states{dc ? ' and DC' : ''}.{' '}
        {totalRecords > located
          ? `${n(totalRecords - located)} are not tied to one state and are not drawn. `
          : ''}
        <Link href="/archive">Open the full archive</Link>.
      </p>
    </figure>
  );
}
