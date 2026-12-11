'use client';

/**
 * Concept 4 — Unified Dossier.
 * Combines the Exhibition Bento Dossier (with a 1-click Expand Map toggle into the
 * 58/42 Split Atlas), interactive Presidential Era Context & Vectors from the live
 * `/presidents` archive, BlackStory's Font Awesome icon system, tactile paper/obsidian
 * textures, and a seamless Obsidian -> Archive Paper (`#F7F3EE`) Reading Folio.
 */
import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowDown,
  faArrowUpRightFromSquare,
  faBookOpen,
  faBuildingColumns,
  faChartSimple,
  faClockRotateLeft,
  faCompass,
  faCompress,
  faExpand,
  faLocationDot,
  faMapLocationDot,
} from '@fortawesome/free-solid-svg-icons';
import { SpatialCompassRadar } from './SpatialCompassRadar';
import { StudioAuthoritySeals } from './StudioAuthoritySeals';
import type { StudioRecordPayload } from './studio-data';
import { StudioGeorgiaChart } from './StudioGeorgiaChart';
import { StudioMapCanvas, type StudioCameraPreset } from './StudioMapCanvas';
import { StudioPresidentialVectors } from './StudioPresidentialVectors';

void React;

export function ConceptUnifiedDossier({ data }: { readonly data: StudioRecordPayload }) {
  const [mapExpanded, setMapExpanded] = useState(false);
  const [activeMilestoneIdx, setActiveMilestoneIdx] = useState(0);
  const [activeSiteId, setActiveSiteId] = useState<string | null>(null);
  const [preset, setPreset] = useState<StudioCameraPreset>('sanctuary');

  const activeMilestone = data.milestones[activeMilestoneIdx] ?? data.milestones[0];

  return (
    <div className="st-unified">
      {/* Upper Spatial & Dossier Register (Obsidian #0C0C0C) */}
      <div
        className={`st-unified__obsidian ${mapExpanded ? 'st-unified__obsidian--expanded' : ''}`}
      >
        {mapExpanded ? (
          <div className="st-unified__split">
            <aside className="st-unified__split-map-col" aria-label="Expanded 3D Savannah Atlas">
              <StudioMapCanvas
                primaryName={data.displayName}
                primaryCoords={data.coords}
                nearbySites={data.nearbySites}
                activeSiteId={activeSiteId}
                onSelectSite={(id) => setActiveSiteId((prev) => (prev === id ? null : id))}
                preset={preset}
                className="st-unified__split-map"
              />

              <div className="st-split__map-hud">
                <div className="st-split__coords">
                  <span>
                    <FontAwesomeIcon
                      icon={faLocationDot}
                      className="st-ico st-ico--xs"
                      aria-hidden="true"
                    />{' '}
                    {data.coords[1].toFixed(4)}° N · {Math.abs(data.coords[0]).toFixed(4)}° W
                  </span>
                  <span>{data.precisionLabel}</span>
                </div>

                <div className="st-unified__hud-actions">
                  <div className="st-preset-row" role="group" aria-label="Map camera perspective">
                    {(['sanctuary', 'district', 'coast'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        className={`st-preset-btn ${preset === mode && !activeSiteId ? 'st-preset-btn--on' : ''}`}
                        onClick={() => {
                          setActiveSiteId(null);
                          setPreset(mode);
                        }}
                      >
                        {mode === 'sanctuary'
                          ? 'Sanctuary 3D'
                          : mode === 'district'
                            ? 'District'
                            : 'Coast'}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="st-expand-btn st-expand-btn--solid"
                    onClick={() => setMapExpanded(false)}
                  >
                    <FontAwesomeIcon
                      icon={faCompress}
                      className="st-ico st-ico--xs"
                      aria-hidden="true"
                    />
                    Return to Dossier
                  </button>
                </div>
              </div>
            </aside>

            <div className="st-unified__split-rail">
              <div className="st-unified__rail-head">
                <h1 className="st-bento__title">{data.displayName}</h1>
                <p className="st-bento__address">
                  <FontAwesomeIcon
                    icon={faLocationDot}
                    className="st-ico st-ico--xs"
                    aria-hidden="true"
                  />{' '}
                  {data.streetLocation} · {data.jurisdictionLabel}
                </p>
              </div>

              <div className="st-section-head">
                <h2 className="st-bento__heading">
                  <FontAwesomeIcon icon={faCompass} className="st-ico" aria-hidden="true" />
                  Nearby in Savannah
                </h2>
                <span className="st-bento__cell-label">Hover or select for proximity arc</span>
              </div>

              <ul className="st-nearby-list" onMouseLeave={() => setActiveSiteId(null)}>
                {data.nearbySites.map((site) => {
                  const active = activeSiteId === site.id;
                  return (
                    <li key={site.id}>
                      <button
                        type="button"
                        className={`st-nearby-row ${active ? 'st-nearby-row--active' : ''}`}
                        onMouseEnter={() => setActiveSiteId(site.id)}
                        onFocus={() => setActiveSiteId(site.id)}
                        onClick={() =>
                          setActiveSiteId((prev) => (prev === site.id ? null : site.id))
                        }
                        aria-pressed={active}
                      >
                        <span className="st-nearby-row__main">
                          <span className="st-nearby-row__name">{site.name}</span>
                          <span className="st-nearby-row__sub">
                            {site.kind} · {site.era} · {site.sources}{' '}
                            {site.sources === 1 ? 'source' : 'sources'}
                          </span>
                        </span>
                        <span className="st-nearby-row__dist">
                          <strong>{site.miles.toFixed(1)} mi</strong>
                          <span>{site.cardinal}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        ) : (
          <div className="st-bento-wrap st-bento-wrap--unified">
            <div className="st-bento">
              {/* Plate 1: Monumental Milestone Artifact */}
              <section
                className="st-bento__cell st-bento__cell--hero st-bento__cell--patina"
                aria-label="Monumental milestone dossier"
              >
                <div className="st-bento__hero-top">
                  <h1 className="st-bento__title">{data.displayName}</h1>
                  <p className="st-bento__address">
                    <FontAwesomeIcon
                      icon={faLocationDot}
                      className="st-ico st-ico--xs"
                      aria-hidden="true"
                    />{' '}
                    {data.streetLocation} · {data.jurisdictionLabel}
                  </p>
                </div>

                <div className="st-bento__monument">
                  <div
                    className="st-monument__years"
                    aria-label={`Documented span ${data.spanStart} to ${data.spanEnd}`}
                  >
                    <button
                      type="button"
                      className={`st-monument__year ${activeMilestoneIdx === 0 ? 'st-monument__year--on' : ''}`}
                      onClick={() => setActiveMilestoneIdx(0)}
                    >
                      {data.spanStart}
                    </button>
                    <span className="st-monument__bridge" aria-hidden="true">
                      <span className="st-monument__line" />
                      <span className="st-monument__span">
                        <FontAwesomeIcon
                          icon={faClockRotateLeft}
                          className="st-ico st-ico--xs"
                          aria-hidden="true"
                        />{' '}
                        {data.spanEnd - data.spanStart} yrs
                      </span>
                      <span className="st-monument__line" />
                    </span>
                    <button
                      type="button"
                      className={`st-monument__year ${activeMilestoneIdx === 1 ? 'st-monument__year--on' : ''}`}
                      onClick={() => setActiveMilestoneIdx(Math.min(1, data.milestones.length - 1))}
                    >
                      {data.spanEnd}
                    </button>
                  </div>

                  {activeMilestone ? (
                    <div className="st-monument__card">
                      <div className="st-monument__card-head">
                        <strong>{activeMilestone.title}</strong>
                        <span>{activeMilestone.locationNote}</span>
                      </div>
                      <p>{activeMilestone.detail}</p>
                    </div>
                  ) : null}

                  <div className="st-unified__jump-row">
                    <a href="#unified-reading-folio" className="st-unified__jump">
                      <FontAwesomeIcon
                        icon={faBookOpen}
                        className="st-ico st-ico--xs"
                        aria-hidden="true"
                      />
                      Continue to Archive Paper Reading Folio
                      <FontAwesomeIcon
                        icon={faArrowDown}
                        className="st-ico st-ico--xs"
                        aria-hidden="true"
                      />
                    </a>
                  </div>
                </div>
              </section>

              {/* Plate 2: Live 3D Savannah Map with 1-click Expand to Split Atlas */}
              <section
                className="st-bento__cell st-bento__cell--map"
                aria-label="Live 3D Savannah Map"
              >
                <div className="st-bento__cell-bar">
                  <span className="st-bento__cell-label">
                    <FontAwesomeIcon
                      icon={faMapLocationDot}
                      className="st-ico st-ico--xs"
                      aria-hidden="true"
                    />{' '}
                    {data.coords[1].toFixed(4)}° N · {Math.abs(data.coords[0]).toFixed(4)}° W
                  </span>
                  <div className="st-unified__map-controls">
                    <div className="st-preset-row" role="group" aria-label="Map angle">
                      {(['sanctuary', 'district', 'coast'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          className={`st-preset-btn ${preset === mode && !activeSiteId ? 'st-preset-btn--on' : ''}`}
                          onClick={() => {
                            setActiveSiteId(null);
                            setPreset(mode);
                          }}
                        >
                          {mode === 'sanctuary'
                            ? '3D Site'
                            : mode === 'district'
                              ? 'District'
                              : 'Coast'}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="st-expand-btn"
                      onClick={() => setMapExpanded(true)}
                      aria-label="Expand 3D map to split atlas view"
                    >
                      <FontAwesomeIcon
                        icon={faExpand}
                        className="st-ico st-ico--xs"
                        aria-hidden="true"
                      />
                      Expand Map
                    </button>
                  </div>
                </div>
                <StudioMapCanvas
                  primaryName={data.displayName}
                  primaryCoords={data.coords}
                  nearbySites={data.nearbySites}
                  activeSiteId={activeSiteId}
                  onSelectSite={(id) => setActiveSiteId((prev) => (prev === id ? null : id))}
                  preset={preset}
                  className="st-bento__map"
                />
              </section>

              {/* Plate 3: Interactive Spatial Compass Radar */}
              <section
                className="st-bento__cell st-bento__cell--radar"
                aria-label="Spatial Compass Radar"
              >
                <div className="st-bento__cell-bar">
                  <h2 className="st-bento__heading">
                    <FontAwesomeIcon icon={faCompass} className="st-ico" aria-hidden="true" />
                    Spatial Compass
                  </h2>
                  <span className="st-bento__cell-label">Proximity only</span>
                </div>
                <SpatialCompassRadar
                  originName={data.displayName}
                  sites={data.nearbySites}
                  activeSiteId={activeSiteId}
                  onHoverSite={setActiveSiteId}
                  onSelectSite={setActiveSiteId}
                />
                <div className="st-bento__city-note">
                  <span>City-level Savannah records:</span>{' '}
                  {data.savannahCityRecords.slice(0, 3).map((rec, i) => (
                    <React.Fragment key={rec.id}>
                      {i > 0 ? ' · ' : ''}
                      <a href={rec.href}>{rec.name}</a>
                    </React.Fragment>
                  ))}
                </div>
              </section>

              {/* Plate 4: Authority Seals Matrix */}
              <section
                className="st-bento__cell st-bento__cell--seals"
                aria-label="Authority Seals Provenance"
              >
                <div className="st-bento__cell-bar">
                  <h2 className="st-bento__heading">
                    <FontAwesomeIcon
                      icon={faBuildingColumns}
                      className="st-ico"
                      aria-hidden="true"
                    />
                    Authority Seals
                  </h2>
                  <span className="st-bento__cell-label">
                    {data.sourceCount} sources · {data.overallGrade}
                  </span>
                </div>
                <StudioAuthoritySeals seals={data.authoritySeals} variant="bento" />
              </section>

              {/* Plate 5: Georgia Demographic Context Figure */}
              <section
                className="st-bento__cell st-bento__cell--ga"
                aria-label="Georgia Demographic Context"
              >
                <div className="st-bento__cell-bar">
                  <h2 className="st-bento__heading">
                    <FontAwesomeIcon icon={faChartSimple} className="st-ico" aria-hidden="true" />
                    Georgia Context
                  </h2>
                  <span className="st-bento__cell-label">{data.georgiaContext.figureId}</span>
                </div>
                <StudioGeorgiaChart context={data.georgiaContext} variant="compact" />
              </section>
            </div>
          </div>
        )}

        {/* Concurrent Presidential Era Context & Vectors (Live `/presidents` archive) */}
        <div className="st-unified__pres-wrap">
          <StudioPresidentialVectors context={data.presidentialContext} />
        </div>
      </div>

      {/* Seamless Tonal Dissolve: Obsidian Dossier Cover -> Archive Paper Reading Folio */}
      <div className="st-mono__dissolve" aria-hidden="true" />

      {/* Lower Prose Register (Tactile Archive Paper #F7F3EE & Black Ink #0C0C0C) */}
      <article id="unified-reading-folio" className="st-mono__paper st-mono__paper--textured">
        <div className="st-mono__sheet">
          <div className="st-mono__folio-bar">
            {/* eslint-disable-next-line @next/next/no-img-element -- static brand lockup */}
            <img
              src="/brand/lockup-light.png"
              alt="BlackStory"
              width={140}
              height={79}
              className="st-mono__lockup"
            />
            <div className="st-mono__folio-meta">
              <span>
                <FontAwesomeIcon
                  icon={faBookOpen}
                  className="st-ico st-ico--xs"
                  aria-hidden="true"
                />{' '}
                Reading Folio
              </span>
              <span aria-hidden="true">·</span>
              <span>{data.eraSpanLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{data.overallGrade}</span>
            </div>
          </div>

          <section className="st-mono__spread">
            <div className="st-mono__editorial">
              <h2 className="st-paper-heading">Historical Record &amp; Context</h2>
              <p className="st-mono__lede">{data.summary}</p>
              <p className="st-mono__body">{data.historicalContext}</p>
              <p className="st-unified__register-note">
                Records carrying extended historical essays, legal plain-language analyses, or
                linked story chapters unfold here on Archive Paper while keeping the Obsidian
                dossier, live 3D map, and presidential vector context anchored above.
              </p>

              <div className="st-mono__actions">
                <a
                  href={data.externalMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="st-paper-link"
                >
                  <FontAwesomeIcon
                    icon={faMapLocationDot}
                    className="st-ico st-ico--xs"
                    aria-hidden="true"
                  />
                  Open Franklin Square in Maps
                </a>
                <a href={data.canonicalPath} className="st-paper-link st-paper-link--secondary">
                  View live record
                  <FontAwesomeIcon
                    icon={faArrowUpRightFromSquare}
                    className="st-ico st-ico--xs"
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>

            <aside
              className="st-mono__span-plate"
              aria-label="Cited chronology and Savannah reading"
            >
              <h3 className="st-unified__aside-title">
                <FontAwesomeIcon
                  icon={faClockRotateLeft}
                  className="st-ico st-ico--xs"
                  aria-hidden="true"
                />{' '}
                Cited Chronology
              </h3>
              <ol className="st-paper-milestones st-paper-milestones--flush">
                {data.milestones.map((m) => (
                  <li key={m.id} className="st-paper-milestone">
                    <div className="st-paper-milestone__head">
                      <span className="st-paper-milestone__year">{m.yearLabel}</span>
                      <span className="st-paper-milestone__title">{m.title}</span>
                    </div>
                    <p className="st-paper-milestone__loc">{m.locationNote}</p>
                    {m.sourceHref ? (
                      <a
                        href={m.sourceHref}
                        target="_blank"
                        rel="noreferrer"
                        className="st-unified__paper-src"
                      >
                        {m.sourceName}{' '}
                        <FontAwesomeIcon
                          icon={faArrowUpRightFromSquare}
                          className="st-ico st-ico--xs"
                          aria-hidden="true"
                        />
                      </a>
                    ) : null}
                  </li>
                ))}
              </ol>

              {data.savannahCityRecords.length > 0 ? (
                <div className="st-unified__aside-block">
                  <h3 className="st-unified__aside-title">Further Reading in Savannah</h3>
                  <p className="st-unified__aside-sub">
                    City-level records documented in Savannah without street coordinates:
                  </p>
                  <ul className="st-unified__city-list">
                    {data.savannahCityRecords.map((rec) => (
                      <li key={rec.id}>
                        <a href={rec.href} className="st-paper-city-strip__link">
                          {rec.name} <span>{rec.era}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </aside>
          </section>
        </div>
      </article>
    </div>
  );
}
