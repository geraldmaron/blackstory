'use client';

/**
 * Concept 3 — Visual Exhibition Bento.
 * Kills vertical blog flow completely: an asymmetric museum dossier matrix pairing
 * a monumental `1773 -> 1859` milestone artifact, live 3D Savannah map plate,
 * Authority Seals matrix, interactive Spatial Compass Radar, and Georgia context figure.
 */
import React, { useState } from 'react';
import { SpatialCompassRadar } from './SpatialCompassRadar';
import { StudioAuthoritySeals } from './StudioAuthoritySeals';
import type { StudioRecordPayload } from './studio-data';
import { StudioGeorgiaChart } from './StudioGeorgiaChart';
import { StudioMapCanvas, type StudioCameraPreset } from './StudioMapCanvas';

void React;

export function ConceptExhibitionBento({ data }: { readonly data: StudioRecordPayload }) {
  const [activeMilestoneIdx, setActiveMilestoneIdx] = useState(0);
  const [activeSiteId, setActiveSiteId] = useState<string | null>(null);
  const [preset, setPreset] = useState<StudioCameraPreset>('sanctuary');

  const activeMilestone = data.milestones[activeMilestoneIdx] ?? data.milestones[0];

  return (
    <div className="st-bento-wrap">
      <div className="st-bento">
        {/* Plate 1: Monumental Milestone Artifact + Identity */}
        <section
          className="st-bento__cell st-bento__cell--hero"
          aria-label="Monumental milestone dossier"
        >
          <div className="st-bento__hero-top">
            <h1 className="st-bento__title">{data.displayName}</h1>
            <p className="st-bento__address">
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
                <span className="st-monument__span">{data.spanEnd - data.spanStart} yrs</span>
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

            <p className="st-bento__context">{data.historicalContext}</p>
          </div>
        </section>

        {/* Plate 2: Live 3D Savannah Architectural Map */}
        <section className="st-bento__cell st-bento__cell--map" aria-label="Live 3D Savannah Map">
          <div className="st-bento__cell-bar">
            <span className="st-bento__cell-label">
              {data.coords[1].toFixed(4)}° N · {Math.abs(data.coords[0]).toFixed(4)}° W
            </span>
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
                  {mode === 'sanctuary' ? '3D Site' : mode === 'district' ? 'District' : 'Coast'}
                </button>
              ))}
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
            <h2 className="st-bento__heading">Spatial Compass</h2>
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
            <h2 className="st-bento__heading">Authority Seals</h2>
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
            <h2 className="st-bento__heading">Georgia Context</h2>
            <span className="st-bento__cell-label">{data.georgiaContext.figureId}</span>
          </div>
          <StudioGeorgiaChart context={data.georgiaContext} variant="compact" />
        </section>
      </div>
    </div>
  );
}
