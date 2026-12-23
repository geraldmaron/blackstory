'use client';

/**
 * Interactive 3D Map & 1-click Split Atlas Expansion for the Exhibition Bento Dossier.
 * Uses `StudioMapCanvas` (Obsidian & Copper 3D MapLibre canvas with SVG fallback) and
 * computes geographic proximity from the published lights catalog (P-02: labeled proximity only,
 * P-03: camera zoom capped by stored precision, P-04: quiet records hold still).
 */
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCompass,
  faCompress,
  faExpand,
  faLocationDot,
  faMapLocationDot,
} from '@fortawesome/free-solid-svg-icons';
import {
  EXACT_RANK,
  eraLabel,
  fromLightRows,
  kindLabel,
  nearTo,
  RANK_PRECISION,
  type Light,
  type LightRow,
} from '../../lib/night/lights';
import { precisionInWords } from '../../lib/map-experience/geo-precision';
import { RecordPrecision } from '../map-experience/precision-diagram';
import { useNightStage } from '../night/NightStage';
import { StudioMapCanvas, type StudioCameraPreset } from '../studio/StudioMapCanvas';
import type { StudioNearbySite } from '../studio/studio-data';

void React;

export type DossierMapBentoProps = {
  readonly title: string;
  readonly light: Light;
  readonly quiet?: boolean;
  readonly heroContent: React.ReactNode;
};

function bearingDegrees(from: readonly [number, number], to: readonly [number, number]): number {
  const rad = Math.PI / 180;
  const lat1 = from[1] * rad;
  const lat2 = to[1] * rad;
  const dLng = (to[0] - from[0]) * rad;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function cardinalOf(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8] ?? 'N';
}

export function DossierMapBento({
  title,
  light,
  quiet = false,
  heroContent,
}: DossierMapBentoProps) {
  const { lights: stageLights } = useNightStage();
  const [fetchedLights, setFetchedLights] = useState<readonly Light[] | null>(null);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [activeSiteId, setActiveSiteId] = useState<string | null>(null);
  const [hoveredSiteId, setHoveredSiteId] = useState<string | null>(null);
  // Respect P-03 precision: exact site gets sanctuary, area/city/county/state stay wider
  const precision = RANK_PRECISION[light.rank] ?? 'city';
  const isExact = light.rank >= EXACT_RANK;
  const defaultPreset: StudioCameraPreset = isExact
    ? 'sanctuary'
    : light.rank >= 3
      ? 'district'
      : 'coast';
  const angleModes: readonly StudioCameraPreset[] = isExact
    ? ['sanctuary', 'district', 'coast']
    : ['district', 'coast'];
  const [preset, setPreset] = useState<StudioCameraPreset>(defaultPreset);

  useEffect(() => {
    if (stageLights !== null) return;
    let dead = false;
    fetch('/atlas/lights')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('lights'))))
      .then((body: { rows: readonly LightRow[] }) => {
        if (!dead) setFetchedLights(fromLightRows(body.rows));
      })
      .catch(() => {
        if (!dead) setFetchedLights([]);
      });
    return () => {
      dead = true;
    };
  }, [stageLights]);

  const allLights = stageLights ?? fetchedLights;

  const nearbySites = useMemo<readonly (StudioNearbySite & { readonly href: string })[]>(() => {
    if (!allLights || allLights.length === 0) return [];
    const others = allLights.filter((item) => item.id !== light.id);
    const result = nearTo(others, light.c);
    return result.sited.slice(0, 6).map(({ light: neighbor, miles }) => {
      const deg = bearingDegrees(light.c, neighbor.c);
      return {
        id: neighbor.id,
        name: neighbor.name,
        kind: kindLabel(neighbor.kind),
        era: eraLabel(neighbor),
        miles,
        bearingDeg: deg,
        cardinal: cardinalOf(deg),
        coords: [neighbor.c[0], neighbor.c[1]] as const,
        place: neighbor.place,
        claims: neighbor.claims,
        sources: neighbor.sources,
        href: neighbor.href,
      };
    });
  }, [allLights, light]);

  const latLabel = `${Math.abs(light.c[1]).toFixed(4)}° ${light.c[1] >= 0 ? 'N' : 'S'}`;
  const lngLabel = `${Math.abs(light.c[0]).toFixed(4)}° ${light.c[0] >= 0 ? 'E' : 'W'}`;
  const precisionText = precisionInWords(precision);

  if (mapExpanded) {
    return (
      <div className="bs-split-atlas">
        <div className="bs-split-atlas__map" aria-label={`Expanded 3D map for ${title}`}>
          <div className="bs-cell-bar">
            <span className="bs-cell-heading">
              <FontAwesomeIcon
                icon={faMapLocationDot}
                className="bs-ico bs-ico--copper"
                aria-hidden="true"
              />
              <span>
                {latLabel} · {lngLabel}
              </span>
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', gap: 4 }} role="group" aria-label="Map angle">
                {angleModes.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`bs-btn bs-btn--sm ${preset === mode && !activeSiteId ? 'bs-btn--primary' : ''}`}
                    onClick={() => {
                      setActiveSiteId(null);
                      setPreset(mode);
                    }}
                  >
                    {mode === 'sanctuary' ? '3D Site' : mode === 'district' ? 'District' : 'Region'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="bs-btn bs-btn--sm bs-btn--primary"
                onClick={() => setMapExpanded(false)}
              >
                <FontAwesomeIcon icon={faCompress} className="bs-ico" aria-hidden="true" />
                <span>Return to record</span>
              </button>
            </div>
          </div>

          <div className="bs-bento__map-wrap" style={{ minHeight: 500 }}>
            <StudioMapCanvas
              primaryName={title}
              primaryCoords={light.c}
              precision={precision}
              nearbySites={nearbySites}
              activeSiteId={activeSiteId}
              hoveredSiteId={hoveredSiteId}
              onSelectSite={(id) => setActiveSiteId((prev) => (prev === id ? null : id))}
              preset={preset}
              interactive={!quiet}
              className="st-unified__split-map"
            />
          </div>

          <div
            className="bs-cell-bar"
            style={{
              borderTop: '1px solid var(--bs-rule-dark)',
              borderBottom: 0,
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <div className="bs-cell-meta">
              <span>{precisionText}</span>
              {!quiet ? <RecordPrecision precision={precision} /> : null}
            </div>
            <span className="bs-cell-meta">Geographic proximity only</span>
          </div>
        </div>

        <aside className="bs-split-atlas__rail" aria-label="Nearby documented places">
          <div>
            <p className="bs-kicker">Split Atlas · Proximity</p>
            <h2 className="bs-bento__title" style={{ fontSize: '1.65rem' }}>
              {title}
            </h2>
            <p className="bs-bento__place">
              <FontAwesomeIcon
                icon={faLocationDot}
                className="bs-ico bs-ico--copper"
                aria-hidden="true"
              />
              <span>{light.place}</span>
            </p>
          </div>

          <div className="bs-cell-bar bs-cell-bar--flush">
            <h3 className="bs-cell-heading">
              <FontAwesomeIcon
                icon={faCompass}
                className="bs-ico bs-ico--copper"
                aria-hidden="true"
              />
              <span>Nearby places</span>
            </h3>
            <span className="bs-cell-meta">Proximity only</span>
          </div>

          {nearbySites.length > 0 ? (
            <ul className="bs-nearby-list" onMouseLeave={() => setHoveredSiteId(null)}>
              {nearbySites.map((site) => {
                const active = activeSiteId === site.id || hoveredSiteId === site.id;
                return (
                  <li key={site.id}>
                    <Link
                      href={site.href}
                      prefetch={false}
                      className={`bs-nearby-row ${active ? 'bs-nearby-row--active' : ''}`}
                      onMouseEnter={() => setHoveredSiteId(site.id)}
                      onFocus={() => setHoveredSiteId(site.id)}
                      onBlur={() => setHoveredSiteId(null)}
                    >
                      <span>
                        <span className="bs-nearby-row__name">{site.name}</span>
                        <span className="bs-nearby-row__sub">
                          {site.kind} · {site.era} · {site.sources}{' '}
                          {site.sources === 1 ? 'source' : 'sources'}
                        </span>
                      </span>
                      <span className="bs-nearby-row__dist">
                        {site.miles.toFixed(1)} mi {site.cardinal}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="bs-cell-meta">No nearby sited records loaded in this area.</p>
          )}
        </aside>
      </div>
    );
  }

  return (
    <div className="bs-bento">
      <section className="bs-bento__cell bs-bento__cell--hero" aria-label="Record overview">
        {heroContent}
      </section>

      <section className="bs-bento__cell bs-bento__cell--map" aria-label="Location map">
        <div className="bs-cell-bar">
          <span className="bs-cell-heading">
            <FontAwesomeIcon
              icon={faMapLocationDot}
              className="bs-ico bs-ico--copper"
              aria-hidden="true"
            />
            <span>
              {latLabel} · {lngLabel}
            </span>
          </span>
          <button
            type="button"
            className="bs-btn bs-btn--sm"
            onClick={() => setMapExpanded(true)}
            aria-label="Expand 3D map to split atlas view"
          >
            <FontAwesomeIcon icon={faExpand} className="bs-ico" aria-hidden="true" />
            <span>Expand Map</span>
          </button>
        </div>

        <div className="bs-bento__map-wrap">
          <StudioMapCanvas
            primaryName={title}
            primaryCoords={light.c}
            precision={precision}
            nearbySites={nearbySites}
            activeSiteId={activeSiteId}
            hoveredSiteId={hoveredSiteId}
            onSelectSite={(id) => setActiveSiteId((prev) => (prev === id ? null : id))}
            preset={preset}
            interactive={!quiet}
            className="st-bento__map"
          />
        </div>

        <div
          className="bs-cell-bar"
          style={{
            borderTop: '1px solid var(--bs-rule-dark)',
            borderBottom: 0,
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div className="bs-cell-meta">
            <span>{precisionText}</span>
            {!quiet ? <RecordPrecision precision={precision} /> : null}
          </div>
          <span className="bs-cell-meta">
            {nearbySites.length > 0 ? `${nearbySites.length} nearby` : 'Placed record'}
          </span>
        </div>
      </section>

      {nearbySites.length > 0 ? (
        <section className="bs-bento__cell bs-bento__cell--wide" aria-label="Nearby on the record">
          <div className="bs-cell-bar bs-cell-bar--flush">
            <h2 className="bs-cell-heading">
              <FontAwesomeIcon
                icon={faCompass}
                className="bs-ico bs-ico--copper"
                aria-hidden="true"
              />
              <span>Nearby on the record</span>
            </h2>
            <span className="bs-cell-meta">Geographic proximity only, not a historical link</span>
          </div>
          <ul
            className="bs-nearby-list"
            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}
            onMouseLeave={() => setHoveredSiteId(null)}
          >
            {nearbySites.slice(0, 4).map((site) => (
              <li key={site.id}>
                <Link
                  href={site.href}
                  prefetch={false}
                  className={`bs-nearby-row ${activeSiteId === site.id || hoveredSiteId === site.id ? 'bs-nearby-row--active' : ''}`}
                  onMouseEnter={() => setHoveredSiteId(site.id)}
                  onFocus={() => setHoveredSiteId(site.id)}
                  onBlur={() => setHoveredSiteId(null)}
                >
                  <span>
                    <span className="bs-nearby-row__name">{site.name}</span>
                    <span className="bs-nearby-row__sub">
                      {site.kind} · {site.era}
                    </span>
                  </span>
                  <span className="bs-nearby-row__dist">
                    {site.miles.toFixed(1)} mi {site.cardinal}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
