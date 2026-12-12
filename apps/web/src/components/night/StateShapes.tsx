'use client';

/**
 * US states drawn on the night map and pressable: shaded in steps, named under the pointer, and
 * framed beside the page's caption card (the chosen ones, or the lower 48). Banned books shades
 * them by challenged titles; Lives lights a census region's states together.
 *
 * Whatever a page does with this it also does in its own controls, so the shapes are an extra
 * for the hand and the eye, kept from readers. With no stage it draws nothing.
 */
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { MapGeoJSONFeature, MapMouseEvent } from 'maplibre-gl';
import { NIGHT, NIGHT_LIGHT_LAYER } from './night-style';
import { isPhone } from './night-engine';
import { useNightStage } from './NightStage';

export type ShapedState = {
  /** Postal code, the shape's id. */
  readonly code: string;
  /** What hovering it says. */
  readonly tip: string;
  /** 0 to 4: how strongly it is shaded. */
  readonly step: number;
  /** Where pressing it goes. */
  readonly href: string;
  readonly chosen?: boolean;
  /** States that light together under the pointer (a region). */
  readonly group?: string;
};

const SOURCE = 'night-states';
const FILL = 'night-states-fill';
const LINE = 'night-states-line';
const NONE = new Set<string>();
const LOWER_48: [[number, number], [number, number]] = [
  [-125, 24.5],
  [-66.5, 49.5],
];

type Shape = { type: string; coordinates: unknown };
const boundsOf = (shape: Shape): [[number, number], [number, number]] => {
  let [west, south, east, north] = [180, 90, -180, -90];
  const walk = (value: unknown): void => {
    if (!Array.isArray(value)) return;
    if (typeof value[0] === 'number') {
      const [lng, lat] = value as [number, number];
      // Alaska's far islands cross the date line; keep the state on one side of it.
      const x = lng > 0 ? lng - 360 : lng;
      west = Math.min(west, x);
      east = Math.max(east, x);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    } else value.forEach(walk);
  };
  walk(shape.coordinates);
  return [
    [west, south],
    [east, north],
  ];
};

export function StateShapes({
  states,
  within,
  lightsOut = false,
}: {
  readonly states: readonly ShapedState[];
  /** Selector of the page whose caption card the states are framed beside. */
  readonly within: string;
  /** The archive's own lights go out under the states. */
  readonly lightsOut?: boolean;
}) {
  const { engine } = useNightStage();
  const router = useRouter();
  const tipRef = useRef<HTMLParagraphElement | null>(null);
  const [shapes, setShapes] = useState<{
    features: { properties: { postalCode: string }; geometry: Shape }[];
  } | null>(null);
  const key = states.map((state) => `${state.code}${state.step}${state.chosen ? 1 : 0}`).join();

  useEffect(() => {
    let live = true;
    fetch('/geo/us-states-20m.geojson')
      .then((response) => response.json())
      .then((data) => live && setShapes(data))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  // The layer: once per page, with the lights out under it.
  useEffect(() => {
    if (!engine || !shapes) return undefined;
    const { map } = engine;
    engine.asleep = false;
    engine.select(null);
    if (lightsOut) engine.only(NONE);
    engine.interactive(true);
    map.cooperativeGestures.enable();
    map.addSource(SOURCE, { type: 'geojson', data: shapes as never, promoteId: 'postalCode' });
    map.addLayer(
      {
        id: FILL,
        type: 'fill',
        source: SOURCE,
        paint: {
          'fill-color': [
            'case',
            ['boolean', ['feature-state', 'near'], false],
            NIGHT.copper,
            [
              'match',
              ['coalesce', ['feature-state', 'step'], 0],
              1,
              NIGHT.copper,
              2,
              NIGHT.copper,
              3,
              NIGHT.copper,
              4,
              NIGHT.paper,
              '#0a0d18',
            ],
          ],
          'fill-opacity': [
            'match',
            ['coalesce', ['feature-state', 'step'], 0],
            1,
            0.22,
            2,
            0.45,
            3,
            0.72,
            4,
            0.9,
            ['case', ['boolean', ['feature-state', 'near'], false], 0.4, lightsOut ? 0.35 : 0],
          ],
        },
      },
      NIGHT_LIGHT_LAYER,
    );
    map.addLayer(
      {
        id: LINE,
        type: 'line',
        source: SOURCE,
        paint: {
          'line-color': NIGHT.sand,
          'line-width': ['case', ['boolean', ['feature-state', 'chosen'], false], 2.5, 0.4],
          'line-opacity': ['case', ['boolean', ['feature-state', 'chosen'], false], 1, 0.35],
        },
      },
      NIGHT_LIGHT_LAYER,
    );
    return () => {
      map.cooperativeGestures.disable();
      engine.interactive(false);
      engine.only(null);
      if (map.getLayer(LINE)) map.removeLayer(LINE);
      if (map.getLayer(FILL)) map.removeLayer(FILL);
      if (map.getSource(SOURCE)) map.removeSource(SOURCE);
    };
  }, [engine, shapes, lightsOut]);

  // The shades, the chosen state and the camera follow the list.
  useEffect(() => {
    if (!engine || !shapes) return undefined;
    const { map } = engine;
    const byCode = new Map(states.map((state) => [state.code, state]));
    for (const feature of shapes.features) {
      const state = byCode.get(feature.properties.postalCode);
      map.setFeatureState(
        { source: SOURCE, id: feature.properties.postalCode },
        { step: state?.step ?? 0, chosen: state?.chosen ?? false },
      );
    }

    const frame = (ease: boolean) => {
      const top = document.querySelector<HTMLElement>(`${within} .ds-night-doc__top`);
      const card = top?.querySelector<HTMLElement>('.ds-night-card');
      const band = top?.offsetHeight ?? window.innerHeight;
      const box = card?.getBoundingClientRect();
      // No band at all: the page stands beside the map (a reader), which has the rest of the window.
      const sheet = document.querySelector<HTMLElement>(`${within} .ds-night-doc__sheet`);
      const beside = band === 0 && sheet ? Math.round(sheet.getBoundingClientRect().right) : 0;
      const padding = beside
        ? { top: 96, right: 24, left: beside + 24, bottom: 200 }
        : {
            top: 96,
            right: 24,
            left: !isPhone() && box ? Math.round(box.right) + 24 : 24,
            // A phone's caption lies across the foot of the band, so the states stay above it.
            bottom: Math.min(
              Math.max(24, window.innerHeight - (isPhone() && box ? box.top : band) + 24),
              window.innerHeight - 96 - 120,
            ),
          };
      // Framed by hand: MapLibre's own fit is not dependable on the globe.
      const chosen = shapes.features.filter((f) => byCode.get(f.properties.postalCode)?.chosen);
      let [[west, south], [east, north]] = LOWER_48;
      if (chosen.length > 0) {
        [west, south, east, north] = [180, 90, -180, -90];
        for (const feature of chosen) {
          // Alaska and Hawaii belong to the West and would pull its frame off the mainland.
          if (chosen.length > 1 && ['AK', 'HI'].includes(feature.properties.postalCode)) continue;
          const [[w, s2], [e, n]] = boundsOf(feature.geometry);
          [west, south, east, north] = [
            Math.min(west, w),
            Math.min(south, s2),
            Math.max(east, e),
            Math.max(north, n),
          ];
        }
      }
      const room = {
        w: Math.max(160, window.innerWidth - padding.left - padding.right),
        h: Math.max(120, window.innerHeight - padding.top - padding.bottom),
      };
      const mid = (south + north) / 2;
      const zoom = Math.min(
        6.5,
        Math.log2((360 * room.w) / (512 * (east - west))),
        Math.log2((170 * room.h) / (512 * (north - south))) +
          Math.log2(Math.cos((mid * Math.PI) / 180)),
      );
      const view = {
        center: [(west + east) / 2, mid] as [number, number],
        zoom: zoom + 0.45,
        pitch: 0,
        bearing: 0,
        padding,
      };
      if (engine.still || !ease) map.jumpTo(view);
      else map.easeTo({ ...view, duration: 1800 });
    };
    frame(true);
    const onResize = () => frame(false);
    window.addEventListener('resize', onResize);

    const at = (event: MapMouseEvent): MapGeoJSONFeature | undefined =>
      map.queryRenderedFeatures(event.point, { layers: [FILL] })[0];
    const onClick = (event: MapMouseEvent) => {
      const state = byCode.get(String(at(event)?.id ?? ''));
      if (state) router.push(state.href, { scroll: false });
    };
    let near: string | undefined;
    const light = (group: string | undefined) => {
      if (group === near) return;
      near = group;
      for (const state of states) {
        if (state.group === undefined) continue;
        map.setFeatureState({ source: SOURCE, id: state.code }, { near: state.group === group });
      }
    };
    const onMove = (event: MapMouseEvent) => {
      const tip = tipRef.current;
      if (!tip) return;
      const state = byCode.get(String(at(event)?.id ?? ''));
      tip.hidden = !state;
      map.getCanvas().style.cursor = state ? 'pointer' : '';
      light(state?.group);
      if (!state) return;
      tip.textContent = state.tip;
      tip.style.transform = `translate(${event.originalEvent.clientX}px, ${event.originalEvent.clientY}px)`;
    };
    const onOut = () => {
      if (tipRef.current) tipRef.current.hidden = true;
      light(undefined);
    };
    map.on('click', onClick);
    map.on('mousemove', onMove);
    map.on('mouseout', onOut);
    return () => {
      window.removeEventListener('resize', onResize);
      map.off('click', onClick);
      map.off('mousemove', onMove);
      map.off('mouseout', onOut);
      map.getCanvas().style.cursor = '';
    };
    // `key` stands for `states`: equal counts on a re-render do not move the camera.
  }, [engine, shapes, key, within, router]);

  return <p ref={tipRef} className="ds-night-tip" aria-hidden="true" hidden />;
}
