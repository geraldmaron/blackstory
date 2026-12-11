'use client';

/**
 * Interactive polar Spatial Compass Radar for Concept 3 (Visual Exhibition Bento).
 * Plots real site-precision Savannah landmarks around First African Baptist Church
 * by true compass azimuth (0 deg = North) and Haversine mileage.
 */
import React from 'react';
import type { StudioNearbySite } from './studio-data';

void React;

export type SpatialCompassRadarProps = {
  readonly originName: string;
  readonly sites: readonly StudioNearbySite[];
  readonly activeSiteId: string | null;
  readonly onHoverSite: (id: string | null) => void;
  readonly onSelectSite: (id: string | null) => void;
};

const CX = 150;
const CY = 150;
const MAX_R = 112;
const MAX_MILES = 11;

function polarPoint(miles: number, bearingDeg: number): { readonly x: number; readonly y: number } {
  // Non-linear radial compression so close downtown sites (1–2 mi) remain legible beside 9–10 mi sites
  const ratio = Math.min(1, Math.pow(Math.max(miles, 0.3) / MAX_MILES, 0.56));
  const r = 18 + ratio * (MAX_R - 18);
  const rad = ((bearingDeg - 90) * Math.PI) / 180;
  return {
    x: Number((CX + Math.cos(rad) * r).toFixed(1)),
    y: Number((CY + Math.sin(rad) * r).toFixed(1)),
  };
}

export function SpatialCompassRadar({
  originName,
  sites,
  activeSiteId,
  onHoverSite,
  onSelectSite,
}: SpatialCompassRadarProps) {
  const activeSite = sites.find((s) => s.id === activeSiteId) ?? null;

  return (
    <div className="st-radar">
      <div className="st-radar__canvas-wrap">
        <svg
          viewBox="0 0 300 300"
          className="st-radar__svg"
          role="img"
          aria-label={`Spatial compass radar centered on ${originName} showing ${sites.length} nearby Savannah sites`}
        >
          {/* Distance rings */}
          {[36, 74, MAX_R].map((radius) => (
            <circle
              key={radius}
              cx={CX}
              cy={CY}
              r={radius}
              fill="none"
              stroke="rgba(233, 191, 133, 0.14)"
              strokeWidth="1"
            />
          ))}

          {/* Cardinal axes */}
          <line
            x1={CX}
            y1={CY - MAX_R - 6}
            x2={CX}
            y2={CY + MAX_R + 6}
            stroke="rgba(247, 243, 238, 0.08)"
            strokeWidth="1"
          />
          <line
            x1={CX - MAX_R - 6}
            y1={CY}
            x2={CX + MAX_R + 6}
            y2={CY}
            stroke="rgba(247, 243, 238, 0.08)"
            strokeWidth="1"
          />

          {/* Cardinal labels */}
          <text x={CX} y={24} textAnchor="middle" className="st-radar__cardinal">
            N
          </text>
          <text x={282} y={CY + 4} textAnchor="middle" className="st-radar__cardinal">
            E
          </text>
          <text x={CX} y={286} textAnchor="middle" className="st-radar__cardinal">
            S
          </text>
          <text x={18} y={CY + 4} textAnchor="middle" className="st-radar__cardinal">
            W
          </text>

          {/* Ring distance labels */}
          <text x={CX + 5} y={CY - 38} className="st-radar__ring-lbl">
            1 mi
          </text>
          <text x={CX + 5} y={CY - 76} className="st-radar__ring-lbl">
            4 mi
          </text>
          <text x={CX + 5} y={CY - 114} className="st-radar__ring-lbl">
            10 mi
          </text>

          {/* Active bearing vector */}
          {activeSite
            ? (() => {
                const pt = polarPoint(activeSite.miles, activeSite.bearingDeg);
                return (
                  <line
                    x1={CX}
                    y1={CY}
                    x2={pt.x}
                    y2={pt.y}
                    stroke="#D68149"
                    strokeWidth="1.8"
                    strokeDasharray="3 3"
                  />
                );
              })()
            : null}

          {/* Nearby site nodes */}
          {sites.map((site) => {
            const pt = polarPoint(site.miles, site.bearingDeg);
            const active = site.id === activeSiteId;
            return (
              <g
                key={site.id}
                className="st-radar__node"
                tabIndex={0}
                role="button"
                aria-label={`${site.name}, ${site.miles.toFixed(1)} miles ${site.cardinal}`}
                onMouseEnter={() => onHoverSite(site.id)}
                onMouseLeave={() => onHoverSite(null)}
                onFocus={() => onHoverSite(site.id)}
                onClick={() => onSelectSite(active ? null : site.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectSite(active ? null : site.id);
                  }
                }}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={active ? 13 : 9}
                  fill="rgba(214, 129, 73, 0.22)"
                  opacity={active ? 1 : 0.4}
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={active ? 5.2 : 3.6}
                  fill={active ? '#F7F3EE' : '#E9BF85'}
                  stroke="#0C0C0C"
                  strokeWidth="1.2"
                />
              </g>
            );
          })}

          {/* Origin Sanctuary */}
          <circle cx={CX} cy={CY} r={9} fill="rgba(214, 129, 73, 0.3)" />
          <circle cx={CX} cy={CY} r={4.5} fill="#F7F3EE" stroke="#D68149" strokeWidth="2.2" />
        </svg>
      </div>

      <div className="st-radar__readout" aria-live="polite">
        {activeSite ? (
          <>
            <span className="st-radar__meta">
              {activeSite.miles.toFixed(1)} mi {activeSite.cardinal} ({activeSite.bearingDeg}°) ·{' '}
              {activeSite.era}
            </span>
            <strong className="st-radar__name">{activeSite.name}</strong>
          </>
        ) : (
          <>
            <span className="st-radar__meta">
              Geographic proximity radar · {sites.length} sited landmarks
            </span>
            <strong className="st-radar__name">Hover any compass point to trace bearing</strong>
          </>
        )}
      </div>
    </div>
  );
}
