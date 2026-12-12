/**
 * Visual historical storytelling panel for a record:
 * 1. Epoch Chronometer: plots the record's documented years proportionally across 1600–2026
 *    with historical anchor markers so the reader sees its place in time at a glance.
 * 2. Provenance Matrix: renders accepted source count as a visual verification bar array.
 */
import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faClockRotateLeft, faShieldHalved } from '@fortawesome/free-solid-svg-icons';

void React;

const MIN_YEAR = 1600;
const MAX_YEAR = 2026;
const SPAN = MAX_YEAR - MIN_YEAR;

const CENTURIES = [1600, 1700, 1800, 1900, 2000] as const;

const ANCHORS = [
  { year: 1776, label: '1776' },
  { year: 1865, label: '1865 Emancipation' },
  { year: 1964, label: '1964 Civil Rights' },
] as const;

const pct = (year: number): number => Math.max(0, Math.min(100, ((year - MIN_YEAR) / SPAN) * 100));

export type RecordChronometerProps = {
  readonly years?: readonly [number, number] | null | undefined;
  readonly sources?: number | undefined;
  readonly quiet?: boolean | undefined;
};

export function RecordChronometer({ years, sources = 0, quiet = false }: RecordChronometerProps) {
  const hasYears = years != null && Number.isFinite(years[0]) && Number.isFinite(years[1]);
  const start = hasYears ? Math.min(years[0], years[1]) : null;
  const end = hasYears ? Math.max(years[0], years[1]) : null;

  if (!hasYears && sources <= 0) return null;

  const left = start !== null ? pct(start) : 0;
  const right = end !== null ? pct(end) : left;
  const width = Math.max(2.2, right - left);
  const duration = start !== null && end !== null ? Math.max(1, end - start) : null;
  const segments = Math.min(Math.max(sources, 0), 10);

  return (
    <section
      className="ds-chrono"
      aria-label="Historical span and source corroboration"
      data-quiet={quiet ? '' : undefined}
    >
      {hasYears && start !== null && end !== null ? (
        <div className="ds-chrono__time">
          <div className="ds-chrono__head">
            <span className="ds-chrono__label">
              <FontAwesomeIcon
                icon={faClockRotateLeft}
                className="ds-night-ico ds-night-ico--accent"
                aria-hidden="true"
              />
              <span>Place in time</span>
            </span>
            <strong className="ds-chrono__span">
              {start === end ? `${start}` : `${start} to ${end}`}
            </strong>
            {duration && duration > 1 ? (
              <span className="ds-chrono__meta">{duration}-year documented span</span>
            ) : null}
          </div>

          <div className="ds-chrono__track" aria-hidden="true">
            <div className="ds-chrono__rail">
              {CENTURIES.map((year) => (
                <span key={year} className="ds-chrono__tick" style={{ left: `${pct(year)}%` }}>
                  <i>{year}</i>
                </span>
              ))}
              {ANCHORS.map((anchor) => (
                <span
                  key={anchor.year}
                  className="ds-chrono__anchor"
                  style={{ left: `${pct(anchor.year)}%` }}
                >
                  <em>{anchor.label}</em>
                </span>
              ))}
              <span className="ds-chrono__bar" style={{ left: `${left}%`, width: `${width}%` }} />
            </div>
          </div>
        </div>
      ) : null}

      {sources > 0 ? (
        <div className="ds-chrono__prov">
          <span className="ds-chrono__label">
            <FontAwesomeIcon
              icon={faShieldHalved}
              className="ds-night-ico ds-night-ico--accent"
              aria-hidden="true"
            />
            <span>Corroboration</span>
          </span>
          <div className="ds-chrono__prov-row">
            <strong className="ds-chrono__count">{sources}</strong>
            <div className="ds-chrono__prov-meta">
              <span>{sources === 1 ? 'Accepted source' : 'Accepted sources'}</span>
              <div className="ds-chrono__bars" aria-hidden="true">
                {Array.from({ length: 10 }, (_, idx) => (
                  <span
                    key={idx}
                    className="ds-chrono__seg"
                    data-on={idx < segments ? '' : undefined}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
