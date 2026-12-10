'use client';

/**
 * A document on the night stage (docs/ui/redesign-2026-12.md section 8, "Record"): the stage is
 * held in the top of the page, on one record's light when the page is about a record, and the
 * page below it is solid ink. This is the stage's half. It reads the page's top block
 * (`.ds-night-doc__top`) and the caption inside it, puts the camera on the record at no sharper
 * a zoom than its stored precision, ties the caption to the light, and lets the stage sleep once
 * the reader has scrolled past it.
 *
 * With no light (a record with no public place, or a page that is not about one) the stage rests
 * on the country.
 *
 * The map is the reader's to steer (`steer`, on by default): it drags and zooms in the band, the
 * two buttons zoom it, and a pressed light opens its record unless the page set its own
 * `engine.onPick` (the Archive goes to the row). A wheel or one finger still scrolls the page;
 * zooming by gesture takes Ctrl or two fingers (MapLibre's cooperative gestures).
 */
import React, { useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import type { Light } from '../../lib/night/lights';
import { clamp } from './night-math';
import { isPhone, openingCamera, type NightEngine } from './night-engine';
import { useNightStage } from './NightStage';

void React;

/** Street-level zoom never sharper than the record's stored precision. */
export const ZOOM_BY_RANK = [6.5, 9.6, 11.8, 14.8, 16.2, 16.4];

export function NightHold({
  light: given = null,
  bounds = null,
  steer = true,
}: {
  readonly light?: Light | null;
  /** With no light: the ground a list's records cover, west, south, east, north. */
  readonly bounds?: readonly [number, number, number, number] | null;
  /** False where the map is not the reader's to move (the memorial, under its wall). */
  readonly steer?: boolean;
}) {
  const { engine } = useNightStage();
  // A re-render hands over an equal record as a new object: the camera moves for a new record only.
  const light = useMemo(() => given, [given?.id]);
  // As text, so equal bounds on a re-render do not move the camera.
  const frame = bounds ? bounds.join(',') : '';
  const markRef = useRef<HTMLSpanElement | null>(null);

  // The top block's height is the stage's band: the timeline sits at its foot (night.css).
  useEffect(() => {
    const top = markRef.current?.closest('.ds-night-doc')?.querySelector('.ds-night-doc__top');
    const root = markRef.current?.closest<HTMLElement>('.ds-night');
    if (!(top instanceof HTMLElement) || !root) return undefined;
    const set = () => root.style.setProperty('--night-band', `${top.offsetHeight}px`);
    set();
    const observer = new ResizeObserver(set);
    observer.observe(top);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--night-band');
    };
  }, []);

  useEffect(() => {
    const doc = markRef.current?.closest('.ds-night-doc');
    const top = doc?.querySelector<HTMLElement>('.ds-night-doc__top');
    if (!engine || !top) return undefined;
    const card = top.querySelector<HTMLElement>('.ds-night-card');
    const quiet = light?.quiet ?? false;

    // The room the map has: beside the caption on a wide window, above it on a phone, and never
    // under the solid page below the band.
    const padding = () => {
      const band = top.offsetHeight;
      const box = card?.getBoundingClientRect();
      const bar = Math.min(118, Math.round(window.innerHeight * 0.18));
      const under = Math.max(0, window.innerHeight - band);
      const phone = isPhone();
      const cardTop = box ? box.top + window.scrollY : band;
      const pad = {
        top: bar,
        right: 0,
        left: !phone && box ? Math.round(Math.min(box.right, window.innerWidth * 0.5)) : 0,
        bottom: Math.round(phone ? Math.max(under, window.innerHeight - cardTop) : under),
      };
      // MapLibre needs some window left between its paddings.
      pad.bottom = Math.min(pad.bottom, window.innerHeight - pad.top - 96);
      return pad;
    };

    engine.asleep = false;
    engine.interactive(steer);
    if (steer) engine.map.cooperativeGestures.enable();

    const cold = performance.now() - engine.born < 1500;
    const cut = engine.still || quiet || cold;
    let settled = cut;
    const began = performance.now();
    // Named so the cleanup can take it back: a flight this effect started and a later run of it
    // cut short must not report itself finished and start the turn under the new flight.
    const onArrive = () => {
      settled = true;
      // A quiet record is a still frame; a reader's own hand on the map ends the turn too.
      engine.orbiting = !!light && !quiet && engine.selected === light && engine.touchedAt < began;
    };
    if (light) {
      const zoom = ZOOM_BY_RANK[light.rank] ?? 11.8;
      const view = { center: [light.c[0], light.c[1]] as [number, number], pitch: 62 };
      if (cut) {
        // Arriving with the page, the map is already there, a little back, and eases in.
        engine.map.jumpTo({
          ...view,
          zoom: engine.still || quiet ? zoom : zoom - 0.5,
          bearing: -18,
          padding: padding(),
        });
        if (!engine.still && !quiet) engine.map.easeTo({ zoom, bearing: 6, duration: 2600 });
      } else {
        engine.map.flyTo({
          ...view,
          zoom,
          bearing: engine.map.getBearing() + 40,
          padding: padding(),
          duration: 2800,
          curve: 1.3,
        });
      }
    } else if (frame) {
      const [west, south, east, north] = frame.split(',').map(Number) as [
        number,
        number,
        number,
        number,
      ];
      engine.map.setPadding(padding());
      try {
        engine.map.fitBounds(
          [
            [west, south],
            [east, north],
          ],
          { padding: 48, maxZoom: 11.5, pitch: 38, bearing: 0, duration: cut ? 0 : 2400 },
        );
      } catch {
        // MapLibre's globe fit throws where the window leaves no room for the bounds.
        engine.map.jumpTo({ center: [(west + east) / 2, (south + north) / 2], zoom: 4 });
      }
    } else {
      const [lng, lat, zoom, pitch, bearing] = openingCamera();
      const rest = { center: [lng, lat] as [number, number], zoom, pitch, bearing };
      if (cut) engine.map.jumpTo({ ...rest, padding: padding() });
      else engine.map.flyTo({ ...rest, padding: padding(), duration: 2400 });
    }
    if (engine.map.isMoving()) engine.map.once('moveend', onArrive);
    else onArrive();

    // The caption's line to its light fades as the page scrolls, and past the band the stage rests.
    let asleep = false;
    const onScroll = () => {
      const band = top.offsetHeight;
      const gone = window.scrollY > band;
      if (gone !== asleep) {
        asleep = gone;
        engine.asleep = gone;
      }
      engine.tie(card, light, light ? clamp(1 - window.scrollY / (band * 0.45)) : 0);
    };
    onScroll();
    const onResize = () => {
      if (settled) engine.map.setPadding(padding());
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      engine.map.off('moveend', onArrive);
      if (steer) {
        engine.map.cooperativeGestures.disable();
        engine.interactive(false);
      }
      engine.asleep = false;
      engine.orbiting = false;
      engine.setNear([]);
      engine.select(null);
      engine.tie(null, null, 0);
    };
  }, [engine, light, frame, steer]);

  return (
    <>
      <span ref={markRef} hidden />
      {steer && engine ? <HoldSteer engine={engine} own={light?.id} /> : null}
    </>
  );
}

/**
 * The reader's hand on a document's map: two zoom buttons, and a pressed light opens its record.
 * Mounted only once the stage exists, so a page rendered without one never asks for a router.
 */
function HoldSteer({
  engine,
  own,
}: {
  readonly engine: NightEngine;
  readonly own: string | undefined;
}) {
  const router = useRouter();
  useEffect(() => {
    engine.onPick = (picked) => {
      if (picked.id !== own) router.push(picked.href);
    };
    return () => {
      engine.onPick = null;
    };
  }, [engine, own, router]);
  return (
    <p className="ds-night-zoom">
      <button type="button" aria-label="Zoom the map in" onClick={() => engine.map.zoomIn()}>
        +
      </button>
      <button type="button" aria-label="Zoom the map out" onClick={() => engine.map.zoomOut()}>
        −
      </button>
    </p>
  );
}
