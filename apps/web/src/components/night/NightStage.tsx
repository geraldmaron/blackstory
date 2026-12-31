'use client';

/**
 * The night stage (docs/ui/redesign-2026-12.md section 8): one living map behind every night
 * surface, mounted by the shell (`SiteShellProviders`) so it stays alive between them.
 *
 * Why this is not `MapStage`: that stage is a flat paper plate whose own law keeps it out from
 * behind text and off every projection but Mercator, and its style application owns a fixed set
 * of layers the night world has none of. The approved direction reverses both rules, so the
 * night world is built beside it and takes surfaces over one at a time; `MapStage` is deleted
 * when the last one moves. It stays unbuilt on these routes, because nothing here speaks to it.
 *
 * The page reads before any of this exists: every scene is server HTML, and the root's
 * `data-night` only adds motion once the map is in. With no WebGL the list and the text are the
 * whole page.
 */
import type { Map as MapLibreMap } from 'maplibre-gl';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import './night.css';
import { isWebGlAvailable } from '../../lib/map-experience/map-libre-lifecycle';
import { holdStill } from '../../lib/map-experience/world-prefs';
import { fromLightRows, type Light, type LightRow } from '../../lib/night/lights';
import { NightEngine, nightPadding, openingCamera } from './night-engine';
import { BUCKET_STARTS } from './night-math';
import { buildNightStyle } from './night-style';

void React;

export type NightStatus = 'pending' | 'ready' | 'unavailable';
export type NightStageValue = {
  readonly status: NightStatus;
  /** The running stage, or null before the map starts and where it cannot. */
  readonly engine: NightEngine | null;
  /** Every published record, or null while the feed is on its way. */
  readonly lights: readonly Light[] | null;
  /** True when the feed could not be read: `lights` is then empty, which is not a count. */
  readonly feedFailed: boolean;
};

const NightContext = createContext<NightStageValue>({
  status: 'pending',
  engine: null,
  lights: null,
  feedFailed: false,
});
export const useNightStage = (): NightStageValue => useContext(NightContext);

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const nightStill = (): boolean => reduced() || holdStill();

/** Timeline axis labels at the bars they start on: 1600, 1800, 1900, 2000. */
const AXIS = [1600, 1800, 1900, 2000].map((year) => ({
  year,
  left: `${((BUCKET_STARTS.indexOf(year) / BUCKET_STARTS.length) * 100).toFixed(1)}%`,
}));

export function NightStage({ children }: { readonly children: React.ReactNode }) {
  const [status, setStatus] = useState<NightStatus>('pending');
  const [engine, setEngine] = useState<NightEngine | null>(null);
  const [lights, setLights] = useState<readonly Light[] | null>(null);
  const [feedFailed, setFeedFailed] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const starsRef = useRef<HTMLCanvasElement | null>(null);
  const horizonRef = useRef<HTMLCanvasElement | null>(null);
  const tetherRef = useRef<SVGSVGElement | null>(null);
  const ribbonRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let dead = false;
    let created: NightEngine | null = null;
    const read = () =>
      fetch('/atlas/lights')
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error('feed'))))
        .then((body: { rows: readonly LightRow[] }) => fromLightRows(body.rows));
    const feed = read()
      // One more try, then say so: the page still reads and the map still travels, with no lights.
      .catch(
        () =>
          new Promise<Light[]>((resolve, reject) =>
            setTimeout(() => read().then(resolve, reject), 1500),
          ),
      )
      .catch((): Light[] => {
        if (!dead) setFeedFailed(true);
        return [];
      });
    void feed.then((loaded) => {
      if (!dead) setLights(loaded);
    });

    const root = rootRef.current;
    const mapBox = mapRef.current;
    const stars = starsRef.current;
    const horizonStars = horizonRef.current;
    const tether = tetherRef.current;
    const ribbon = ribbonRef.current;
    if (!root || !mapBox || !stars || !horizonStars || !tether || !ribbon || !isWebGlAvailable()) {
      setStatus('unavailable');
      return () => {
        dead = true;
      };
    }

    void (async () => {
      let map: MapLibreMap | null = null;
      try {
        const gl = (await import('maplibre-gl')).default;
        if (dead) return;
        const [lng, lat, zoom, pitch, bearing] = openingCamera();
        map = new gl.Map({
          container: mapBox,
          style: buildNightStyle(),
          center: [lng, lat],
          zoom,
          pitch,
          bearing,
          maxPitch: 80,
          attributionControl: { compact: true },
          canvasContextAttributes: { antialias: true },
        });
        map.jumpTo({ padding: nightPadding() });
        const live = map;
        const [loaded] = await Promise.all([
          feed,
          new Promise<void>((resolve) => void live.once('load', () => resolve())),
        ]);
        if (dead) {
          live.remove();
          return;
        }
        live
          .getCanvas()
          .setAttribute(
            'aria-label',
            'Map of records. Every place on it is also in the list beside it.',
          );
        // The credits are a license obligation: one tap away behind the "i", not a box on the map.
        const credit = mapBox.querySelector('.maplibregl-ctrl-attrib');
        credit?.classList.remove('maplibregl-compact-show');
        credit?.removeAttribute('open');
        created = new NightEngine(
          gl,
          live,
          loaded,
          { root, mapBox, stars, horizonStars, tether, ribbon },
          nightStill(),
        );
        setEngine(created);
        setStatus('ready');
      } catch {
        map?.remove();
        if (!dead) setStatus('unavailable');
      }
    })();

    return () => {
      dead = true;
      created?.destroy();
      setEngine(null);
    };
  }, []);

  // "Hold still" is the shell's switch; the stage follows it without a reload.
  useEffect(() => {
    if (!engine) return undefined;
    const sync = () => {
      engine.still = nightStill();
      rootRef.current?.toggleAttribute('data-still', engine.still);
    };
    const onClick = (event: MouseEvent) => {
      if ((event.target as HTMLElement).closest('.ds-world-controls__button'))
        window.setTimeout(sync, 0);
    };
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    sync();
    document.addEventListener('click', onClick);
    media.addEventListener('change', sync);
    return () => {
      document.removeEventListener('click', onClick);
      media.removeEventListener('change', sync);
    };
  }, [engine]);

  const value = useMemo(
    () => ({ status, engine, lights, feedFailed }),
    [status, engine, lights, feedFailed],
  );

  return (
    <NightContext.Provider value={value}>
      <div
        className="ds-night"
        data-night={status}
        data-ground="ink"
        data-ground-fixed=""
        ref={rootRef}
      >
        <div className="ds-night__sky" aria-hidden="true" />
        <canvas className="ds-night__stars" aria-hidden="true" ref={starsRef} />
        <div className="ds-night__map" ref={mapRef} />
        <div className="ds-night__horizon" aria-hidden="true">
          <canvas ref={horizonRef} />
          <i />
        </div>
        <div className="ds-night__air" aria-hidden="true" />
        <svg className="ds-night__tether" aria-hidden="true" ref={tetherRef}>
          <path pathLength={1} />
          <circle r={3} />
        </svg>
        {/* The country's timeline. Decoration for a sighted reader: every number on it is also in
            the page's own text, so it is hidden from a screen reader. */}
        <div className="ds-night-ribbon ds-night-glass" aria-hidden="true" ref={ribbonRef}>
          <div className="ds-night-ribbon__head">
            <span data-ribbon-label="">Records by decade</span>
            <b data-ribbon-year="" />
          </div>
          <div className="ds-night-ribbon__bars">
            {BUCKET_STARTS.map((start) => (
              <i key={start} data-bar="" />
            ))}
          </div>
          <div className="ds-night-ribbon__axis">
            {AXIS.map(({ year, left }) => (
              <span key={year} style={{ left }}>
                {year}
              </span>
            ))}
          </div>
        </div>
        {children}
        {status === 'unavailable' ? (
          <>
            <div className="ds-night__fallback-atlas" aria-hidden="true" />
            <p className="ds-night__note" role="status">
              The map could not start in this browser. Everything on this page still works.
            </p>
          </>
        ) : null}
      </div>
    </NightContext.Provider>
  );
}
