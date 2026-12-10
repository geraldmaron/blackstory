'use client';

/**
 * The Banned books page's hand on the map. A challenge report names a state and nothing finer, so
 * the map is the states themselves: each one shaded by how many titles carry a cited challenge
 * there, in the same steps as the tile grid it replaces. Pressing a state narrows the list to it
 * and the map closes in on it. The archive's own lights are out here; they are records, and a
 * ban is not one.
 *
 * The list's State menu and the ranked list do everything this does, so the map is an extra for
 * the hand and the eye, kept from readers. With no stage the page keeps its tile grid.
 */
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { MapGeoJSONFeature, MapMouseEvent } from 'maplibre-gl';
import { NIGHT, NIGHT_LIGHT_LAYER } from '../../components/night/night-style';
import { isPhone } from '../../components/night/night-engine';
import { useNightStage } from '../../components/night/NightStage';
import { tileStep } from './books-steps';

export type BooksStageState = {
  readonly code: string;
  readonly name: string;
  readonly count: number;
  /** The list narrowed to this state. */
  readonly href: string;
};

const SOURCE = 'book-states';
const FILL = 'book-states-fill';
const LINE = 'book-states-line';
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

export function BooksStage({
  states,
  current,
}: {
  readonly states: readonly BooksStageState[];
  /** The state the list is narrowed to, or `all`. */
  readonly current: string;
}) {
  const { engine } = useNightStage();
  const router = useRouter();
  const tipRef = useRef<HTMLParagraphElement | null>(null);
  const [shapes, setShapes] = useState<{
    features: { properties: { postalCode: string }; geometry: Shape }[];
  } | null>(null);
  const key = states.map((state) => `${state.code}${state.count}`).join();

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
    engine.only(NONE);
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
            0.35,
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
  }, [engine, shapes]);

  // The shades, the chosen state and the camera follow the list.
  useEffect(() => {
    if (!engine || !shapes) return undefined;
    const { map } = engine;
    const byCode = new Map(states.map((state) => [state.code, state]));
    const max = Math.max(1, ...states.map((state) => state.count));
    for (const feature of shapes.features) {
      const code = feature.properties.postalCode;
      map.setFeatureState(
        { source: SOURCE, id: code },
        { step: tileStep(byCode.get(code)?.count ?? 0, max), chosen: code === current },
      );
    }

    const top = document.querySelector<HTMLElement>('.ds-books .ds-night-doc__top');
    const card = top?.querySelector<HTMLElement>('.ds-night-card');
    const band = top?.offsetHeight ?? window.innerHeight;
    const box = card?.getBoundingClientRect();
    const padding = {
      top: 96,
      right: 24,
      left: !isPhone() && box ? Math.round(box.right) + 24 : 24,
      // A phone's caption lies across the foot of the band, so the states stay above it.
      bottom: Math.min(
        Math.max(24, window.innerHeight - (isPhone() && box ? box.top : band) + 24),
        window.innerHeight - 96 - 120,
      ),
    };
    const chosen = shapes.features.find((feature) => feature.properties.postalCode === current);
    // Framed by hand: MapLibre's own fit is not dependable on the globe.
    const [[west, south], [east, north]] = chosen ? boundsOf(chosen.geometry) : LOWER_48;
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
    if (engine.still) map.jumpTo(view);
    else map.easeTo({ ...view, duration: 1800 });

    const at = (event: MapMouseEvent): MapGeoJSONFeature | undefined =>
      map.queryRenderedFeatures(event.point, { layers: [FILL] })[0];
    const onClick = (event: MapMouseEvent) => {
      const state = byCode.get(String(at(event)?.id ?? ''));
      if (state) router.push(state.href, { scroll: false });
    };
    const onMove = (event: MapMouseEvent) => {
      const tip = tipRef.current;
      if (!tip) return;
      const state = byCode.get(String(at(event)?.id ?? ''));
      tip.hidden = !state;
      map.getCanvas().style.cursor = state ? 'pointer' : '';
      if (!state) return;
      tip.textContent = `${state.name}, ${state.count.toLocaleString('en-US')} ${state.count === 1 ? 'title' : 'titles'}`;
      tip.style.transform = `translate(${event.originalEvent.clientX}px, ${event.originalEvent.clientY}px)`;
    };
    const onOut = () => {
      if (tipRef.current) tipRef.current.hidden = true;
    };
    map.on('click', onClick);
    map.on('mousemove', onMove);
    map.on('mouseout', onOut);
    return () => {
      map.off('click', onClick);
      map.off('mousemove', onMove);
      map.off('mouseout', onOut);
      map.getCanvas().style.cursor = '';
    };
    // `key` stands for `states`: equal counts on a re-render do not move the camera.
  }, [engine, shapes, key, current, router]);

  return <p ref={tipRef} className="ds-night-tip" aria-hidden="true" hidden />;
}
