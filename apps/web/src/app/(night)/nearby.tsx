'use client';

/**
 * Nearby (docs/ui/redesign-2026-12.md section 7): what is on the record near a point.
 *
 * The list is the page. It is the keyboard and screen reader way in and the whole experience
 * where the map cannot start; the map beside it only ever says the same thing. A position is
 * asked for on a press, used in this tab, and kept in memory: it is not sent to BlackStory,
 * written to the address or stored.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { NearbyListSkeleton } from '../../components/loading/SurfaceSkeleton';
import { PlaceControl, type PlaceResolved } from '../../components/map-experience/PlaceControl';
import { nightPadding, placedWords } from '../../components/night/night-engine';
import { milesLabel } from '../../components/night/night-math';
import { nearRequestHeld, onNearRequest } from '../../components/night/night-readout';
import { useNightStage } from '../../components/night/NightStage';
import { placeIndex, suggestPlaces } from '../../lib/night/place-suggest';
import { buildQuietSafeFocusCamera } from '../../lib/night/spatial-archive';
import {
  buildCoarseLocationAnalyticsEvent,
  recordCoarseLocationAnalyticsEvent,
} from '../../lib/geocode/analytics-client';
import { requestBrowserLocation } from '../../lib/geocode/browser-geolocation';
import {
  eraLabel,
  kindLabel,
  NEAR_MILES,
  nearTo,
  proofLabel,
  type Light,
  type NearCity,
} from '../../lib/night/lights';
import { LOCATE_FAILURE_MESSAGES } from '../explore/hooks/use-locate-me';
import { LocateGlyph } from '../../components/night/NearLink';

void React;

type Area = {
  readonly title: string;
  readonly note: string;
  readonly c: readonly [number, number];
  /** The reader's own position: drawn as "you are here". */
  readonly mine: boolean;
  /** A record picked on the map, kept at the head of its own list. */
  readonly pin?: Light;
  /** The record whose page asked for its surroundings: it is the middle, not a neighbor. */
  readonly from?: string;
};

/**
 * Where the reader last was here, so Back from a full record returns to the same list and place.
 * Memory only, like the request that opens this page: gone on reload, never in the address.
 */
let kept: { readonly area: Area; readonly index: number | null } | null = null;

export function Nearby({ cities }: { readonly cities: readonly NearCity[] }) {
  const router = useRouter();
  const { engine, lights, feedFailed } = useNightStage();
  /** Counts the reader's choices, so a slow answer to an earlier one is dropped. */
  const asked = useRef(0);
  // A press that asked for somewhere new is on its way: it opens on that, not on the last place.
  const [back] = useState(() => (nearRequestHeld() ? null : kept));
  const [area, setArea] = useState<Area | null>(back?.area ?? null);
  const [index, setIndex] = useState<number | null>(back?.index ?? null);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [said, say] = useState('');
  const [summary, setSummary] = useState<{ readonly id: string; readonly text: string } | null>(
    null,
  );
  const panelRef = useRef<HTMLElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const near = useMemo(
    () =>
      area && lights
        ? nearTo(
            area.from ? lights.filter((light) => light.id !== area.from) : lights,
            area.c,
            area.pin,
          )
        : null,
    [area, lights],
  );
  const rows = useMemo(
    () => (near ? [...near.sited, ...near.also.map((light) => ({ light, miles: null }))] : []),
    [near],
  );
  const shown = index === null ? null : (rows[index]?.light ?? null);
  useEffect(() => {
    kept = area ? { area, index } : null;
  }, [area, index]);

  const open = useCallback((next: Area, at: number | null = null) => {
    asked.current += 1;
    setStatusMessage(null);
    setErrorMessage(null);
    setBusy(false);
    setArea(next);
    setIndex(at);
  }, []);

  const locate = useCallback(async () => {
    const mine = (asked.current += 1);
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage('Finding your location...');
    say('Finding your location');
    const outcome = await requestBrowserLocation(
      typeof navigator === 'undefined' ? undefined : navigator.geolocation,
    );
    // The reader chose something else while the browser was asking: that choice stands.
    if (mine !== asked.current) return;
    if (!outcome.ok) {
      recordCoarseLocationAnalyticsEvent(
        buildCoarseLocationAnalyticsEvent('manual_fallback_used', undefined),
      );
      // Preserve prior `area` and `index` so a failed GPS lookup never wipes visible results.
      setBusy(false);
      setStatusMessage(null);
      setErrorMessage(LOCATE_FAILURE_MESSAGES[outcome.reason]);
      say(LOCATE_FAILURE_MESSAGES[outcome.reason]);
      return;
    }
    recordCoarseLocationAnalyticsEvent(
      buildCoarseLocationAnalyticsEvent('browser_location_used', undefined),
    );
    const { lng, lat, accuracy } = outcome.position;
    const within = accuracy
      ? `Accurate to about ${Math.max(10, Math.round(accuracy / 10) * 10)} m. `
      : '';
    open({
      title: 'Near you',
      note: `${within}Your position stays on this device.`,
      c: [lng, lat],
      mine: true,
    });
  }, [open]);

  // A press of "Near me" or "Explore Durham" elsewhere opens here on what it asked for.
  useEffect(
    () =>
      onNearRequest((request) => {
        if (request.kind === 'locate') void locate();
        else
          open({
            title: request.name,
            note: request.note ?? 'Nearest to the middle of town first.',
            ...(request.from ? { from: request.from } : {}),
            c: request.c,
            mine: false,
          });
      }),
    [locate, open],
  );

  // The map is the reader's here: it takes gestures, every light is on, and a light can be picked.
  useEffect(() => {
    if (!engine) return undefined;
    engine.interactive(true);
    // The part of the window the panel covers changes with the window.
    const onResize = () => engine.map.setPadding(nightPadding());
    window.addEventListener('resize', onResize);
    engine.setYear(2100);
    engine.ribbonAt(1, 2100);
    engine.onPick = (light) =>
      open(
        {
          title: `Near ${light.name}`,
          note: 'Nearest to the place you picked first.',
          c: light.c,
          mine: false,
          pin: light,
        },
        0,
      );
    return () => {
      window.removeEventListener('resize', onResize);
      engine.onPick = null;
      engine.whereName = () => 'United States';
      engine.interactive(false);
      engine.setNear([]);
      engine.select(null);
      engine.setMe(null);
      engine.tie(null, null, 0);
    };
  }, [engine, open]);

  // The list and the map always say the same thing.
  useEffect(() => {
    if (!engine) return;
    engine.whereName = () => (near?.town || area?.title) ?? 'United States';
    engine.setMe(area?.mine ? area.c : null);
    engine.setNear(near ? near.sited.map((entry) => entry.light) : []);
    if (!area || !near || index !== null) return;
    engine.select(null);
    engine.tie(null, null, 0);
    const points = [area.c, ...near.sited.slice(0, 5).map((entry) => entry.light.c)];
    const lngs = points.map((p) => p[0]);
    const lats = points.map((p) => p[1]);
    // The window's covered part is the map's own padding; the fit adds a margin inside what is left.
    engine.map.setPadding(nightPadding());
    const view = { pitch: 52, bearing: -14, duration: 2600, animate: !engine.still };
    try {
      engine.map.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        { ...view, padding: 40, maxZoom: 15.4 },
      );
    } catch {
      // MapLibre's globe fit throws where the window leaves no room for the bounds: go to the point.
      engine.map.flyTo({ ...view, center: [area.c[0], area.c[1]], zoom: 12.5 });
    }
  }, [area, engine, index, near]);

  useEffect(() => {
    if (!engine || !shown) return;
    engine.select(shown);
    engine.tie(panelRef.current, shown, 1);
    engine.orbiting = false;
    const camera = buildQuietSafeFocusCamera(shown, {
      currentBearing: engine.map.getBearing(),
      still: engine.still,
    });
    const padding = nightPadding();
    if (camera.mode === 'jump') {
      engine.map.jumpTo({
        center: camera.center,
        zoom: camera.zoom,
        pitch: camera.pitch,
        bearing: camera.bearing,
        padding,
      });
      return;
    }
    if (camera.mode === 'ease') {
      // Quiet / violence-adjacent records stay flat and calm, with no dramatic pitch or orbit (P-04).
      engine.map.easeTo({
        center: camera.center,
        zoom: camera.zoom,
        pitch: camera.pitch,
        bearing: camera.bearing,
        padding,
        duration: camera.duration,
      });
      return;
    }
    engine.map.flyTo({
      center: camera.center,
      zoom: camera.zoom,
      pitch: camera.pitch,
      bearing: camera.bearing,
      padding,
      duration: camera.duration,
      curve: camera.curve ?? 1.3,
      animate: !engine.still,
    });
    const began = performance.now();
    void engine.map.once('moveend', () => {
      // A quiet record or a flight the reader cut short never orbits.
      engine.orbiting =
        camera.orbit && !shown.quiet && engine.selected === shown && engine.touchedAt < began;
    });
  }, [engine, shown]);

  // The record's own published summary, asked for when its panel opens.
  useEffect(() => {
    if (!shown) return undefined;
    const controller = new AbortController();
    fetch(`/atlas/lights?id=${encodeURIComponent(shown.id)}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('summary'))))
      .then((body: { summary?: string }) => setSummary({ id: shown.id, text: body.summary ?? '' }))
      .catch(() => undefined);
    return () => controller.abort();
  }, [shown]);

  // A new view starts at its top, with focus on it, and says what it holds.
  const viewKey = shown ? `record:${shown.id}` : area ? `list:${area.title}` : 'home';
  // Compared by view, not by a first-run flag: an effect that runs twice on mount (React's strict
  // mode) must still leave focus at the top of the page on arrival.
  const lastView = useRef(viewKey);
  useEffect(() => {
    if (lastView.current === viewKey) return;
    lastView.current = viewKey;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    bodyRef.current?.focus();
  }, [viewKey]);
  useEffect(() => {
    if (shown) say(`${shown.name}. ${placedWords(shown)}.`);
    else if (area && near && !feedFailed) {
      const nearest = near.sited[0];
      say(
        nearest
          ? `${area.title}. ${near.sited.length} places listed, nearest first. The nearest is ${nearest.light.name}, ${milesLabel(nearest.miles)} away.`
          : `${area.title}. Nothing is on the record yet.`,
      );
    }
  }, [area, feedFailed, near, shown]);

  const places = useMemo(() => (lights ? placeIndex(lights) : []), [lights]);
  const suggestPlace = useCallback((typed: string) => suggestPlaces(typed, places), [places]);
  const onResolved = useCallback(
    (resolved: PlaceResolved) => {
      if (resolved.kind === 'record') return;
      if (resolved.kind === 'area') {
        const { place } = resolved;
        if (place.kind === 'state') {
          router.push(`/archive?state=${encodeURIComponent(place.code)}`);
          return;
        }
        return open({
          title: place.name,
          note: 'Nearest to the place you typed first.',
          c: place.c,
          mine: false,
        });
      }
      const { lat, lng } = resolved.target.viewport;
      open({
        title: resolved.target.label,
        note: 'Nearest to the place you typed first.',
        c: [lng, lat],
        mine: false,
      });
    },
    [open, router],
  );
  const home = () => {
    asked.current += 1;
    setArea(null);
    setIndex(null);
    setStatusMessage(null);
    setErrorMessage(null);
  };
  const next = shown && rows.length > 1 ? rows[((index ?? 0) + 1) % rows.length]!.light : null;
  const nearest = near?.sited[0];
  // A summary that only repeats the name says nothing the heading has not.
  const text = shown && summary?.id === shown.id && summary.text !== shown.name ? summary.text : '';

  const row = (entry: { readonly light: Light; readonly miles: number | null }, i: number) => (
    <li key={entry.light.id}>
      <button className="bs-nearby-row" type="button" onClick={() => setIndex(i)}>
        <span>
          <span className="bs-nearby-row__name">{entry.light.name}</span>
          <span className="bs-nearby-row__sub">
            {kindLabel(entry.light.kind)} · {eraLabel(entry.light)}
          </span>
        </span>
        <span className="bs-nearby-row__dist">
          {entry.miles === null ? '' : milesLabel(entry.miles)}
        </span>
      </button>
    </li>
  );

  return (
    <aside className="bs-near-panel" aria-label="Places near a point" ref={panelRef}>
      <div className="bs-near-panel__body" tabIndex={-1} ref={bodyRef}>
        {errorMessage ? (
          <p className="ds-place__alert" role="alert" style={{ marginBottom: 16 }}>
            {errorMessage}
          </p>
        ) : null}
        {statusMessage ? (
          <p className="bs-near-panel__note" role="status">
            {statusMessage}
          </p>
        ) : null}
        {shown ? (
          <>
            <button
              className="bs-btn bs-btn--sm"
              type="button"
              onClick={() => setIndex(null)}
              style={{ marginBottom: 18 }}
            >
              <span aria-hidden="true">←</span> Back to list
            </button>
            <p className="bs-kicker">
              {kindLabel(shown.kind)} · {eraLabel(shown)}
            </p>
            <h2 className="bs-near-panel__title">{shown.name}</h2>
            {text ? <p className="bs-near-panel__note">{text}</p> : null}
            <div className="bs-near-panel__proof" aria-label="Evidence and placement">
              <div className="bs-near-panel__proof-row">
                <strong>Evidence:</strong> <span>{proofLabel(shown)}</span>
              </div>
              <div className="bs-near-panel__proof-row">
                <strong>Place:</strong> <span>{placedWords(shown)}</span>
              </div>
            </div>
          </>
        ) : area ? (
          <>
            <p className="bs-kicker">Nearby</p>
            <h2 className="bs-near-panel__title">{area.title}</h2>
            <p className="bs-near-panel__note">{area.note}</p>
            {feedFailed ? (
              <p className="bs-near-panel__note" role="alert">
                The records did not load. Reload the page to try again.
              </p>
            ) : !near ? (
              <NearbyListSkeleton />
            ) : (
              <>
                {near.far && nearest ? (
                  <p className="bs-near-panel__note">
                    Nothing within {NEAR_MILES} miles is on the record yet. The nearest is{' '}
                    {nearest.light.name}, {milesLabel(nearest.miles)} away.
                  </p>
                ) : null}
                <ol className="bs-nearby-list">{near.sited.map((entry, i) => row(entry, i))}</ol>
                {near.also.length > 0 ? (
                  <div style={{ marginTop: 24 }}>
                    <p className="bs-kicker">Also on the record in {near.town.split(',')[0]}</p>
                    <p className="bs-near-panel__note">
                      These are placed at the city or county, so they carry no distance.
                    </p>
                    <ul className="bs-nearby-list">
                      {near.also.map((light, i) =>
                        row({ light, miles: null }, near.sited.length + i),
                      )}
                    </ul>
                  </div>
                ) : null}
              </>
            )}
          </>
        ) : (
          <>
            <p className="bs-kicker">Obsidian Atlas · Nearby</p>
            <h1 className="bs-near-panel__title">
              Find what is <em>near you</em>
            </h1>
            <div className="bs-atlas-actions">
              <button
                className="bs-btn bs-btn--primary"
                type="button"
                onClick={() => void locate()}
                disabled={busy}
                aria-busy={busy || undefined}
              >
                <LocateGlyph />
                Use my location
              </button>
            </div>
            <p className="bs-near-panel__note">
              Your position stays on this device and is never sent to BlackStory. The map loads its
              tiles for the area in view.
            </p>
            <p className="bs-kicker" style={{ marginTop: 20 }}>
              Or type a place
            </p>
            <div className="ds-night-place">
              <PlaceControl
                catalogFeatures={[]}
                onResolved={onResolved}
                suggestPlace={suggestPlace}
                offersRecords={false}
                placed={false}
                radiusId="all"
                onRadiusChange={() => undefined}
              />
            </div>
            {cities.length > 0 ? (
              <div style={{ marginTop: 24 }}>
                <p className="bs-kicker">Or start with a city</p>
                <div className="bs-near-panel__cities">
                  {cities.map((city) => (
                    <button
                      key={city.name}
                      className="bs-btn bs-btn--sm"
                      type="button"
                      onClick={() =>
                        open({
                          title: city.name,
                          note: `${city.count} records here have a known site.`,
                          c: city.c,
                          mine: false,
                        })
                      }
                    >
                      {city.name.split(',')[0]}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
      {shown ? (
        <div className="bs-near-panel__foot">
          {next ? (
            <button
              className="bs-btn bs-btn--primary"
              type="button"
              onClick={() => setIndex(((index ?? 0) + 1) % rows.length)}
              aria-label={`Next place: ${next.name}`}
            >
              Next place <span aria-hidden="true">→</span>
            </button>
          ) : null}
          <Link className="bs-btn" href={shown.href}>
            Open record
          </Link>
        </div>
      ) : area ? (
        <div className="bs-near-panel__foot">
          <button className="bs-btn" type="button" onClick={home}>
            Change place
          </button>
        </div>
      ) : null}
      <p className="ds-visually-hidden" role="status">
        {said}
      </p>
    </aside>
  );
}
