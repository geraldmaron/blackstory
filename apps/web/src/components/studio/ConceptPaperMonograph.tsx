'use client';

/**
 * Concept 2 — Obsidian & Archive Paper Monograph.
 * Full-bleed dark obsidian/bronze 3D Savannah opener dissolving seamlessly into a tactile
 * Archive Paper (`#F7F3EE`) & Black Ink (`#0C0C0C`) editorial spread with Mahogany & Copper ink.
 */
import React, { useState } from 'react';
import { StudioAuthoritySeals } from './StudioAuthoritySeals';
import type { StudioRecordPayload } from './studio-data';
import { StudioGeorgiaChart } from './StudioGeorgiaChart';
import { StudioMapCanvas, type StudioCameraPreset } from './StudioMapCanvas';

void React;

export function ConceptPaperMonograph({ data }: { readonly data: StudioRecordPayload }) {
  const [preset, setPreset] = useState<StudioCameraPreset>('sanctuary');
  const [activeSiteId, setActiveSiteId] = useState<string | null>(null);

  return (
    <div className="st-mono">
      {/* Opening Obsidian & Bronze 3D Stage */}
      <section className="st-mono__opener" aria-label="Savannah 3D opening plate">
        <StudioMapCanvas
          primaryName={data.displayName}
          primaryCoords={data.coords}
          nearbySites={data.nearbySites}
          activeSiteId={activeSiteId}
          onSelectSite={(id) => setActiveSiteId((prev) => (prev === id ? null : id))}
          preset={preset}
          className="st-mono__map"
        />

        <div className="st-mono__opener-scrim" aria-hidden="true" />

        <div className="st-mono__opener-content">
          <div className="st-mono__opener-inner">
            <div className="st-mono__opener-bar">
              <span className="st-mono__coord-tag">
                {data.coords[1].toFixed(4)}° N, {Math.abs(data.coords[0]).toFixed(4)}° W ·{' '}
                {data.jurisdictionLabel}
              </span>
              <div className="st-preset-row" role="group" aria-label="Camera elevation">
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
                      ? 'Sanctuary'
                      : mode === 'district'
                        ? 'District'
                        : 'Coast'}
                  </button>
                ))}
              </div>
            </div>

            <h1 className="st-mono__title">{data.displayName}</h1>
            <p className="st-mono__subtitle">{data.streetLocation}</p>
          </div>
        </div>
      </section>

      {/* Seamless Tonal Dissolve from Obsidian Ink into Tactile Archive Paper */}
      <div className="st-mono__dissolve" aria-hidden="true" />

      {/* Archive Paper (#F7F3EE) & Black Ink (#0C0C0C) Editorial Monograph */}
      <article className="st-mono__paper">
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
              <span>{data.eraSpanLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{data.overallGrade}</span>
              <span aria-hidden="true">·</span>
              <span>{data.sourceCount} cited holdings</span>
            </div>
          </div>

          <section className="st-mono__spread">
            <div className="st-mono__editorial">
              <p className="st-mono__lede">{data.summary}</p>
              <p className="st-mono__body">{data.historicalContext}</p>
              <div className="st-mono__actions">
                <a
                  href={data.externalMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="st-paper-link"
                >
                  Open Franklin Square in Maps
                </a>
                <a href={data.canonicalPath} className="st-paper-link st-paper-link--secondary">
                  View live record
                </a>
              </div>
            </div>

            <aside className="st-mono__span-plate" aria-label="Documented architectural span">
              <div className="st-span-plate__years">
                <span className="st-span-plate__num">{data.spanStart}</span>
                <span className="st-span-plate__arrow" aria-hidden="true">
                  →
                </span>
                <span className="st-span-plate__num">{data.spanEnd}</span>
              </div>
              <p className="st-span-plate__caption">
                {data.spanEnd - data.spanStart} years between congregation organization at Brampton
                Plantation and completion of the Savannah Grey brick sanctuary on Franklin Square.
              </p>

              <ol className="st-paper-milestones">
                {data.milestones.map((m) => (
                  <li key={m.id} className="st-paper-milestone">
                    <div className="st-paper-milestone__head">
                      <span className="st-paper-milestone__year">{m.yearLabel}</span>
                      <span className="st-paper-milestone__title">{m.title}</span>
                    </div>
                    <p className="st-paper-milestone__loc">{m.locationNote}</p>
                    <p className="st-paper-milestone__detail">{m.detail}</p>
                  </li>
                ))}
              </ol>
            </aside>
          </section>

          <section className="st-mono__band" aria-labelledby="mono-provenance-heading">
            <div className="st-mono__band-head">
              <h2 id="mono-provenance-heading" className="st-paper-heading">
                Archival Provenance &amp; Authority Seals
              </h2>
              <p className="st-paper-sub">
                Six cited holdings grouped by issuing institution. Select a seal to inspect archival
                links.
              </p>
            </div>
            <StudioAuthoritySeals seals={data.authoritySeals} variant="paper" />
          </section>

          <section className="st-mono__band" aria-labelledby="mono-nearby-heading">
            <div className="st-mono__band-head">
              <h2 id="mono-nearby-heading" className="st-paper-heading">
                Savannah Geographic Proximity
              </h2>
              <p className="st-paper-sub">
                Sited Chatham County landmarks measured from Franklin Square. Select any place to
                inspect its bearing on the top map.
              </p>
            </div>

            <div className="st-paper-nearby-grid">
              {data.nearbySites.map((site) => {
                const active = activeSiteId === site.id;
                return (
                  <button
                    key={site.id}
                    type="button"
                    className={`st-paper-site ${active ? 'st-paper-site--active' : ''}`}
                    onClick={() => {
                      const next = active ? null : site.id;
                      setActiveSiteId(next);
                      if (next) window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    aria-pressed={active}
                  >
                    <span className="st-paper-site__dist">
                      {site.miles.toFixed(1)} mi · {site.cardinal}
                    </span>
                    <strong className="st-paper-site__name">{site.name}</strong>
                    <span className="st-paper-site__meta">
                      {site.era} · {site.sources} {site.sources === 1 ? 'source' : 'sources'}
                    </span>
                  </button>
                );
              })}
            </div>

            {data.savannahCityRecords.length > 0 ? (
              <div className="st-paper-city-strip">
                <span className="st-paper-city-strip__label">
                  Also documented in Savannah (city-level records, no street coordinate):
                </span>
                <div className="st-paper-city-strip__list">
                  {data.savannahCityRecords.map((rec) => (
                    <a key={rec.id} href={rec.href} className="st-paper-city-strip__link">
                      {rec.name} <span>{rec.era}</span>
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          <section className="st-mono__band st-mono__band--last" aria-labelledby="mono-ga-heading">
            <div className="st-mono__band-head">
              <h2 id="mono-ga-heading" className="st-paper-heading">
                Georgia Demographic Context
              </h2>
              <p className="st-paper-sub">
                Statewide census shift from 2010 to 2020. Contextual framing for Georgia as a whole.
              </p>
            </div>
            <StudioGeorgiaChart context={data.georgiaContext} variant="paper" />
          </section>
        </div>
      </article>
    </div>
  );
}
