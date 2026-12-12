'use client';

/**
 * Concept 1 — Living Split Atlas.
 * Persistent 55% live 3D Savannah map beside a fluid 45% visual narrative column.
 * Hovering or selecting nearby Savannah sites flies the camera and draws a glowing copper arc.
 */
import React, { useState } from 'react';
import { StudioAuthoritySeals } from './StudioAuthoritySeals';
import type { StudioRecordPayload } from './studio-data';
import { StudioGeorgiaChart } from './StudioGeorgiaChart';
import { StudioMapCanvas, type StudioCameraPreset } from './StudioMapCanvas';

void React;

export function ConceptSplitAtlas({ data }: { readonly data: StudioRecordPayload }) {
  const [activeSiteId, setActiveSiteId] = useState<string | null>(null);
  const [preset, setPreset] = useState<StudioCameraPreset>('sanctuary');

  return (
    <div className="st-split">
      <aside className="st-split__stage" aria-label="Live 3D Savannah Atlas">
        <StudioMapCanvas
          primaryName={data.displayName}
          primaryCoords={data.coords}
          nearbySites={data.nearbySites}
          activeSiteId={activeSiteId}
          onSelectSite={(id) => setActiveSiteId((prev) => (prev === id ? null : id))}
          preset={preset}
          className="st-split__map"
        />

        <div className="st-split__map-hud">
          <div className="st-split__coords">
            <span>
              {data.coords[1].toFixed(4)}° N · {Math.abs(data.coords[0]).toFixed(4)}° W
            </span>
            <span>{data.precisionLabel}</span>
          </div>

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
                    ? 'Historic District'
                    : 'Savannah Coast'}
              </button>
            ))}
          </div>
        </div>
      </aside>

      <article className="st-split__narrative">
        <header className="st-split__hero">
          <h1 className="st-split__title">{data.displayName}</h1>
          <div className="st-split__place-line">
            <span>{data.streetLocation}</span>
            <span className="st-dot" aria-hidden="true">
              ·
            </span>
            <span>{data.jurisdictionLabel}</span>
          </div>
          <p className="st-split__lede">{data.summary}</p>

          <div className="st-split__signals">
            <div className="st-signal">
              <span className="st-signal__num">
                {data.spanStart}–{data.spanEnd}
              </span>
              <span className="st-signal__label">Documented span</span>
            </div>
            <div className="st-signal">
              <span className="st-signal__num">{data.sourceCount}</span>
              <span className="st-signal__label">Corroborating sources</span>
            </div>
            <div className="st-signal">
              <span className="st-signal__num">{data.overallGrade}</span>
              <span className="st-signal__label">Evidence standing</span>
            </div>
          </div>
        </header>

        <section className="st-split__section" aria-labelledby="split-milestones-heading">
          <h2 id="split-milestones-heading" className="st-section-title">
            Chronology in Brick and Congregation
          </h2>
          <ol className="st-spine">
            {data.milestones.map((m) => (
              <li key={m.id} className="st-spine__node">
                <div className="st-spine__year">{m.yearLabel}</div>
                <div className="st-spine__content">
                  <h3 className="st-spine__title">{m.title}</h3>
                  <p className="st-spine__place">{m.locationNote}</p>
                  <p className="st-spine__detail">{m.detail}</p>
                  <div className="st-spine__source">
                    <span>{m.evidenceGrade}</span>
                    <span aria-hidden="true">·</span>
                    {m.sourceHref ? (
                      <a href={m.sourceHref} target="_blank" rel="noreferrer">
                        {m.sourceName}
                      </a>
                    ) : (
                      <span>{m.sourceName}</span>
                    )}
                  </div>
                </div>
              </li>
            ))}
            <li className="st-spine__node st-spine__node--context">
              <div className="st-spine__year">Legacy</div>
              <div className="st-spine__content">
                <h3 className="st-spine__title">Institutional Continuity</h3>
                <p className="st-spine__detail">{data.historicalContext}</p>
              </div>
            </li>
          </ol>
        </section>

        <section className="st-split__section" aria-labelledby="split-seals-heading">
          <div className="st-section-head">
            <h2 id="split-seals-heading" className="st-section-title">
              Authority Seals
            </h2>
            <span className="st-section-note">
              {data.authoritySeals.length} repositories · {data.sourceCount} holdings
            </span>
          </div>
          <StudioAuthoritySeals seals={data.authoritySeals} variant="obsidian" />
        </section>

        <section className="st-split__section" aria-labelledby="split-nearby-heading">
          <div className="st-section-head">
            <h2 id="split-nearby-heading" className="st-section-title">
              Nearby in Savannah
            </h2>
            <span className="st-section-note">Hover or select to trace proximity arc</span>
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
                    onClick={() => setActiveSiteId((prev) => (prev === site.id ? null : site.id))}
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

          {data.savannahCityRecords.length > 0 ? (
            <div className="st-city-also">
              <span className="st-city-also__label">
                Also documented in Savannah (city-level records, not pinned to a street):
              </span>
              <div className="st-city-also__items">
                {data.savannahCityRecords.map((rec) => (
                  <a key={rec.id} href={rec.href} className="st-city-also__link">
                    {rec.name} <span>({rec.era})</span>
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        <section className="st-split__section" aria-labelledby="split-ga-heading">
          <h2 id="split-ga-heading" className="st-section-title">
            Georgia in Context
          </h2>
          <StudioGeorgiaChart context={data.georgiaContext} variant="obsidian" />
        </section>

        <footer className="st-split__foot">
          <a
            href={data.externalMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="st-action-link"
          >
            Open Franklin Square in Maps
          </a>
          <a href={data.canonicalPath} className="st-action-link st-action-link--muted">
            View live record route
          </a>
        </footer>
      </article>
    </div>
  );
}
