'use client';

/**
 * Country (design-direction-v11.md §4.1): an index hands the persistent plate the records its
 * list is showing, and the world holds the right of the screen beside the list. No second map:
 * this is the one `MapStage`.
 *
 * The lights and the list are the same set. Every light is a row on some page of the list; a row
 * with no public point has no light. The list is the accessible equivalent, so nothing here is
 * reachable only through the map.
 *
 * The map beside the list is the reader's, as on every search-results map: drag pans, the wheel
 * and double-click zoom, the canvas is a Tab stop for arrow keys and +/-, and the shared control
 * stack gives the single-pointer way to move it (WCAG 2.5.7) plus a way back to the whole list.
 *
 * Wide screens with a working plate only (`country.css` lays the sheet out from 64rem). Narrower,
 * or without WebGL, the index is the document it always was and no plate is built.
 */
import React, { useCallback, useEffect, useState } from 'react';

import { useRouter } from 'next/navigation';
import { US_CONUS_BOUNDS } from '@repo/domain/map/geography';
import type { ExploreMapFeature } from '../../lib/map-experience/build-explore-map-source';
import type { ListLight } from '../../lib/map-experience/list-lights';
import { nationalFieldPatch } from '../../lib/map-experience/national-field';
import { CAMERA_EASING_SLOW_OUT } from '../../lib/map-experience/camera-presets';
import { useReducedMotion } from '../../lib/motion/use-reduced-motion';
import { MapControls, PAN_OFFSETS } from '../map-experience/MapControls';
import { useOptionalMapStage } from './MapStage';
import { OverlapChooser } from './OverlapChooser';

void React;

const WIDE = '(min-width: 64rem)';
/** The Map view's step sizes (AtlasExperience.tsx), so both maps move the same distance. */
const STEP_MS = 250;
const PAN_STEP_PX = 100;

export type IndexCountryProps = {
  /** The records in the list (every page of it) that have a public point. */
  readonly lights: readonly ListLight[];
};

export function IndexCountry({ lights }: IndexCountryProps) {
  const stage = useOptionalMapStage();
  const router = useRouter();
  const [wide, setWide] = useState(false);
  const available = stage?.mapAvailable ?? false;
  const reducedMotion = useReducedMotion();
  const [bearing, setBearing] = useState(0);

  /** The country, in the part of the window the sheet leaves uncovered. */
  const land = useCallback(
    (mode: 'fly' | 'cut') => {
      const sheet = document.querySelector('.ds-country')?.getBoundingClientRect().right ?? 0;
      stage?.flyPreset(
        'national',
        { bounds: US_CONUS_BOUNDS },
        {
          mode,
          // The world's side can be narrower than the country at the plate's national floor.
          zoomFloor: 'fit',
          pitch: 0,
          bearing: 0,
          padding: { top: 72, bottom: 48, left: sheet + 24, right: 24 },
        },
      );
    },
    [stage],
  );

  useEffect(() => {
    const query = window.matchMedia(WIDE);
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!stage || !wide) return;
    const root = document.documentElement;
    if (!available) {
      // No plate: the sheet goes back to being the whole document (country.css).
      root.dataset.worldOff = '';
      return () => {
        delete root.dataset.worldOff;
      };
    }
    stage.patchData(
      nationalFieldPatch(
        // `ListLight` is every field the ungrouped plate reads; the rest is not worth sending.
        { type: 'FeatureCollection', features: lights as readonly ExploreMapFeature[] },
        { clusteringEnabled: false },
      ),
    );
    stage.applyViewState({
      selectedState: undefined,
      selectedEdge: undefined,
      selectedEntity: undefined,
    });
    // Cold, there is no plate to fly yet: land the frame as a cut once it exists.
    let timer: number | undefined;
    if (stage.getMap() === null) {
      let checks = 0;
      timer = window.setInterval(() => {
        checks += 1;
        if (stage.getMap() !== null) land('cut');
        if (stage.getMap() !== null || checks > 150) window.clearInterval(timer);
      }, 200);
    } else {
      land('fly');
    }
    root.dataset.worldOn = '';
    // The reader steers it: live posture, the same hand-off the Map view makes (ArchiveMap.tsx).
    stage.setBrowseLive(true);
    const unsubscribeRotate = stage.subscribe('rotate', setBearing);
    return () => {
      window.clearInterval(timer);
      unsubscribeRotate();
      stage.setBrowseLive(false);
      delete root.dataset.worldOn;
    };
  }, [available, land, lights, stage, wide]);

  /** Pointing at a row, or focusing it, lifts its light. */
  useEffect(() => {
    if (!stage || !wide || !available) return;
    const lit = new Set(lights.map((light) => light.properties.entityId));
    let current: string | undefined;
    const lift = (event: Event) => {
      const id = (event.target as Element | null)
        ?.closest?.('[data-record-id]')
        ?.getAttribute('data-record-id');
      const next = id && lit.has(id) ? id : undefined;
      if (next === current) return;
      current = next;
      stage.applyViewState({
        selectedState: undefined,
        selectedEdge: undefined,
        selectedEntity: next,
      });
    };
    document.addEventListener('mouseover', lift);
    document.addEventListener('focusin', lift);
    return () => {
      document.removeEventListener('mouseover', lift);
      document.removeEventListener('focusin', lift);
    };
  }, [available, lights, stage, wide]);

  /** A light is a way to its record. */
  useEffect(
    () =>
      stage?.subscribe('select', (entityId) => {
        const light = lights.find((row) => row.properties.entityId === entityId);
        if (light) router.push(light.properties.href);
      }),
    [lights, router, stage],
  );

  const ease = (options: Record<string, unknown>) =>
    stage?.getMap()?.easeTo({
      ...options,
      duration: reducedMotion ? 0 : STEP_MS,
      easing: CAMERA_EASING_SLOW_OUT,
    } as never);

  if (!stage || !wide || !available) return null;
  return (
    <>
      <MapControls
        className="ds-country__controls"
        onPan={(direction) => {
          const map = stage.getMap();
          if (!map) return;
          const [x, y] = PAN_OFFSETS[direction];
          ease({ center: map.getCenter(), offset: [-x * PAN_STEP_PX, -y * PAN_STEP_PX] });
        }}
        onZoom={(delta) => {
          const map = stage.getMap();
          if (map) ease({ zoom: map.getZoom() + delta });
        }}
        onFit={() => land('fly')}
        bearing={bearing}
        onResetBearing={() => ease({ bearing: 0 })}
      />
      <OverlapChooser stage={stage} records={lights} />
    </>
  );
}
