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
 * The map is the reader's to steer (`steer`, on by default; see HoldSteer): it drags and zooms
 * in the band, opens to the full window, and a pressed light shows its card. A wheel or one finger still scrolls the page;
 * zooming by gesture takes Ctrl or two fingers (MapLibre's cooperative gestures).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  eraLabel,
  kindLabel,
  lightBounds,
  tipLines,
  townHref,
  type Light,
} from '../../lib/night/lights';
import { clamp } from './night-math';
import { isPhone, openingCamera, placedWords, type NightEngine } from './night-engine';
import { NightPlace, PLACE_EVENT } from './NightPlace';
import { useNightStage } from './NightStage';

void React;

/** Street-level zoom never sharper than the record's stored precision. */
export const ZOOM_BY_RANK = [6.5, 9.6, 11.8, 14.8, 16.2, 16.4];

/**
 * Full screen is one place, the Archive's map, because that is where the filters are. Asked for
 * on another page it opens there with the camera left where the reader had it; `wideBack` says
 * leaving it should return to the page that asked. Memory only.
 */
/** From this width a list and the map stand side by side (56rem = 896px, covers 1000x800 laptops). */
const SPLIT_FROM = '(min-width: 56rem)';
/** Narrower than that, on a window tall enough, the map is pinned above the list instead. */
const ABOVE = '(max-width: 55.9375rem) and (min-height: 34rem)';
/** The share of the window the map keeps there (`--map-win` in records-index.css). */
const MAP_WIN = 0.44;

let wide = false;
let wideBack = false;

/**
 * Keeps `--night-band` at the height of the page's top block, which the timeline and the map's
 * credits sit at the foot of. Any page with the stage showing needs it, steered or at rest.
 */
export function watchBand(mark: Element | null): (() => void) | undefined {
  const top = mark?.closest('.ds-night-doc')?.querySelector('.ds-night-doc__top');
  const root = mark?.closest<HTMLElement>('.ds-night');
  if (!(top instanceof HTMLElement) || !root) return undefined;
  const set = () => root.style.setProperty('--night-band', `${top.offsetHeight}px`);
  set();
  const observer = new ResizeObserver(set);
  observer.observe(top);
  return () => {
    observer.disconnect();
    root.style.removeProperty('--night-band');
  };
}

/**
 * Full screen without a list beside it: the map's room is what its own controls leave, measured,
 * so a light is never framed under the place field, the filters or the count at the foot.
 */
function fullPadding() {
  const gap = 12;
  const shown = (selector: string) => {
    const box = document.querySelector<HTMLElement>(selector)?.getBoundingClientRect();
    return box && box.width > 0 && box.height > 0 ? box : null;
  };
  const over = [
    'header.ds-bar',
    ".ds-night[data-map='full'] .ds-night-fullbar",
    ".ds-night[data-map='full'] .ds-records-toolbar",
    ".ds-night[data-map='full'] .ds-records-active",
  ];
  const top = Math.max(0, ...over.map((selector) => shown(selector)?.bottom ?? 0)) + gap;
  const dock = shown('.ds-night-fulllist');
  const column = shown('.ds-night-zoom');
  const right =
    column && column.left > window.innerWidth / 2 ? window.innerWidth - column.left + gap : 0;
  const bottom = dock ? window.innerHeight - dock.top + gap : gap;
  // MapLibre needs some window left between its paddings (a phone on its side has little).
  return {
    top,
    right,
    left: 0,
    bottom: Math.max(0, Math.min(bottom, window.innerHeight - top - 96)),
  };
}

export function NightHold({
  light: given = null,
  bounds = null,
  steer = true,
  filters = false,
  split = false,
  count,
}: {
  readonly light?: Light | null;
  /** With no light: the ground a list's records cover, west, south, east, north. */
  readonly bounds?: readonly [number, number, number, number] | null;
  /** False where the map is not the reader's to move (the memorial, under its wall). */
  readonly steer?: boolean;
  /** True on the page that holds the list's filters (the Archive): full screen stays here. */
  readonly filters?: boolean;
  /** True where a list stands beside the map on a wide window (the Archive): the map keeps the
   * room to the list's right for the whole page, awake, and the wheel over it zooms. */
  readonly split?: boolean;
  /** How many records the page's list holds: full screen says so where the list has no room. */
  readonly count?: number;
}) {
  const { engine } = useNightStage();
  // A re-render hands over an equal record as a new object: the camera moves for a new record only.
  const light = useMemo(() => given, [given?.id]);
  // As text, so equal bounds on a re-render do not move the camera.
  const frame = bounds ? bounds.join(',') : '';
  const markRef = useRef<HTMLSpanElement | null>(null);

  // The top block's height is the stage's band: the timeline sits at its foot (night.css).
  useEffect(() => watchBand(markRef.current), []);

  useEffect(() => {
    const doc = markRef.current?.closest('.ds-night-doc');
    const top = doc?.querySelector<HTMLElement>('.ds-night-doc__top');
    if (!engine || !top) return undefined;
    const card = top.querySelector<HTMLElement>('.ds-night-card');
    const quiet = light?.quiet ?? false;

    // The room the map has: beside the caption on a wide window, above it on a phone, and never
    // under the solid page below the band.
    const beside = () => split && window.matchMedia(SPLIT_FROM).matches;
    const above = () => split && window.matchMedia(ABOVE).matches;
    const padding = () => {
      // When the Google Maps-style Archive drawer is collapsed, give the 3D globe 100% of the viewport.
      if (beside()) {
        const collapsed = doc?.getAttribute('data-drawer-collapsed') === 'true';
        if (collapsed) return { top: 72, right: 0, bottom: 0, left: 0 };
        const list = doc?.querySelector<HTMLElement>('.ds-night-doc__sheet');
        const left = Math.round(list?.getBoundingClientRect().right ?? 0);
        return { top: 72, right: 0, bottom: 0, left: Math.min(left, window.innerWidth - 320) };
      }
      if (wide && !beside()) return fullPadding();
      if (above() && !wide) {
        const collapsed = doc?.getAttribute('data-drawer-collapsed') === 'true';
        if (collapsed) return { top: 56, right: 0, left: 0, bottom: 72 };
        return {
          top: 72,
          right: 0,
          left: 0,
          bottom: Math.round(window.innerHeight * (1 - MAP_WIN)),
        };
      }
      const band = top.offsetHeight;
      // Hidden in full screen, where the map has the whole window.
      const box = card && card.offsetHeight > 0 ? card.getBoundingClientRect() : undefined;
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
    if (steer && !beside() && !above()) engine.map.cooperativeGestures.enable();
    engine.setYear(2100);
    engine.ribbonAt(1, 2100);
    engine.select(light);
    engine.whereName = () => 'United States';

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
      // Full screen asked for from another page: the camera stays where the reader had it.
      if (wide) engine.map.setPadding(padding());
      else if (cut) engine.map.jumpTo({ ...rest, padding: padding() });
      else engine.map.flyTo({ ...rest, padding: padding(), duration: 2400 });
    }
    if (engine.map.isMoving()) engine.map.once('moveend', onArrive);
    else onArrive();

    // The caption's line to its light fades as the page scrolls, and past the band the stage rests.
    let asleep = false;
    const onScroll = () => {
      const band = top.offsetHeight;
      // Pinned above the list, the map rests only once the page has moved on to the footer.
      const gone = above()
        ? window.scrollY > window.innerHeight * 0.6
        : !beside() && window.scrollY > band;
      if (gone !== asleep) {
        asleep = gone;
        engine.asleep = gone;
      }
      // No line to a caption that full screen has put away.
      const shown = !!card && card.offsetHeight > 0;
      engine.tie(card, light, light && shown ? clamp(1 - window.scrollY / (band * 0.45)) : 0);
    };
    onScroll();
    const onResize = () => {
      onScroll();
      // Eased, so what was framed stays framed in the room the map now has.
      if (settled) engine.map.easeTo({ padding: padding(), duration: engine.still ? 0 : 500 });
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
  }, [engine, light, frame, steer, split]);

  return (
    <>
      <span ref={markRef} hidden />
      {steer && engine ? (
        <HoldSteer
          engine={engine}
          own={light}
          filters={filters}
          split={split}
          count={count}
          frame={frame}
        />
      ) : null}
    </>
  );
}

/**
 * The reader's hand on a document's map: zoom, full screen, the name of the light under the
 * pointer, and a card for the light they press. Mounted only once the stage exists, so a page
 * rendered without one never asks for the router's links.
 *
 * Full screen gives the map the window: the caption and the page step aside (the Archive keeps
 * its filters over the map, and its list beside them where a list fits), gestures no longer need Ctrl or two fingers, and Escape or the same
 * button returns the page.
 */
function HoldSteer({
  engine,
  own,
  filters,
  split,
  count,
  frame,
}: {
  readonly engine: NightEngine;
  readonly own: Light | null;
  readonly filters: boolean;
  readonly split: boolean;
  readonly count: number | undefined;
  /** The list's ground as text (`NightHold`), empty for the whole archive. */
  readonly frame: string;
}) {
  const router = useRouter();
  const { lights } = useNightStage();
  const [full, setFull] = useState(false);
  const toggle = () => {
    if (filters) {
      // Unified Google Maps-style drawer on /archive: toggling fullscreen collapses/expands the
      // side drawer instead of spawning a second disparate floating-card map UI.
      window.dispatchEvent(new CustomEvent('bs-archive-drawer-toggle'));
      return;
    }
    if (!filters) {
      wide = true;
      wideBack = true;
      router.push('/archive#map');
    }
  };
  // On /archive (`filters === true`), `#map` is handled directly by `ArchiveDrawerToggle`
  // (collapsing the side drawer cleanly to reveal the full 3D globe without legacy `data-map=full`).
  const asked = useRef(false);
  const [find, setFind] = useState(false);
  useEffect(() => {
    if (filters) return;
    const want = window.location.hash.startsWith('#map');
    if (want && !asked.current) {
      wide = true;
      setFull(true);
      setFind(window.location.hash === '#map-find');
    }
    asked.current = want;
  });
  // Leaving the Archive ends full screen: the next page opens as itself.
  useEffect(
    () => () => {
      if (filters) wide = false;
    },
    [filters],
  );
  const turn = (by: number) => {
    engine.orbiting = false;
    engine.map.rotateTo(by === 0 ? 0 : engine.map.getBearing() + by, { duration: 500 });
  };
  const [picked, setPicked] = useState<Light | null>(null);
  const tipRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    engine.onPick = (light) => {
      if (light.id === own?.id) return;
      // One card at a time: the pressed light's, never its hover card beside it.
      if (tipRef.current) tipRef.current.hidden = true;
      setPicked(light);
      engine.select(light);
      // Where the page lists this record, the list comes to its row.
      document
        .querySelector(`[data-record-id="${CSS.escape(light.id)}"]`)
        ?.scrollIntoView({ block: 'center', behavior: engine.still ? 'auto' : 'smooth' });
    };
    // A touch has no hover: a tap is a press, and it gets the card alone.
    const touch = window.matchMedia('(hover: none)');
    engine.onHover = (light, at) => {
      const tip = tipRef.current;
      if (!tip) return;
      tip.hidden = !light || touch.matches;
      if (!light) return;
      tipLines(light).forEach((line, n) => {
        tip.children[n]!.textContent = line;
      });
      tip.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
    };
    engine.onTown = (place) => router.push(townHref(place));
    return () => {
      engine.onPick = null;
      engine.onHover = null;
      engine.onTown = null;
    };
  }, [engine, own, router]);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.ds-night');
    if (!root) return undefined;
    if (full) {
      root.dataset.map = 'full';
      window.scrollTo({ top: 0, behavior: 'instant' });
      engine.map.cooperativeGestures.disable();
    } else {
      delete root.dataset.map;
      if (!(split && window.matchMedia(`${SPLIT_FROM}, ${ABOVE}`).matches))
        engine.map.cooperativeGestures.enable();
    }
    // The hold measures the room the map has from the page; it has just changed.
    const raf = requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    const onKey = (event: KeyboardEvent) => {
      // An open filter menu takes Escape first.
      if (
        event.key === 'Escape' &&
        full &&
        !document.querySelector('.ds-records-toolbar [aria-expanded="true"]')
      )
        toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      delete root.dataset.map;
    };
  }, [engine, full, split]);

  // Opened without a list beside it, full screen frames what the list holds in the room its
  // controls leave: the band's camera on a phone is the low orbit, with the country at its top.
  // Once per opening; a new filter while open is the hold's own frame (NightHold).
  const fitted = useRef(false);
  useEffect(() => {
    if (!full) {
      fitted.current = false;
      return undefined;
    }
    if (fitted.current || window.matchMedia(SPLIT_FROM).matches) return undefined;
    const ground = frame
      ? (frame.split(',').map(Number) as [number, number, number, number])
      : lights
        ? lightBounds(lights)
        : null;
    if (!ground) return undefined;
    const [west, south, east, north] = ground;
    // After the resize above has laid out the controls the padding is measured from.
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        // Marked here, not before: a run cut short by a new render must still fit.
        fitted.current = true;
        engine.orbiting = false;
        engine.map.setPadding(fullPadding());
        try {
          engine.map.fitBounds(
            [
              [west, south],
              [east, north],
            ],
            {
              padding: 8,
              maxZoom: 11.5,
              pitch: 0,
              bearing: 0,
              duration: engine.still ? 0 : 1200,
            },
          );
        } catch {
          // MapLibre's globe fit throws where the window leaves no room for the bounds.
        }
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [engine, full, frame, lights]);

  const close = () => {
    setPicked(null);
    engine.select(own);
  };

  return (
    <>
      <p className="ds-night-zoom">
        <button type="button" aria-pressed={full} aria-label="Full screen map" onClick={toggle}>
          <Glyph
            d={
              full
                ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'
                : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'
            }
          />
        </button>
        <button
          type="button"
          aria-label="Zoom the map in"
          data-zoom
          onClick={() => {
            // A reader's own move: a list that follows the map follows this too.
            window.dispatchEvent(new CustomEvent(PLACE_EVENT, { detail: '' }));
            engine.map.zoomIn();
          }}
        >
          <Glyph d="M12 5v14M5 12h14" />
        </button>
        <button
          type="button"
          aria-label="Zoom the map out"
          data-zoom
          onClick={() => {
            // A reader's own move: a list that follows the map follows this too.
            window.dispatchEvent(new CustomEvent(PLACE_EVENT, { detail: '' }));
            engine.map.zoomOut();
          }}
        >
          <Glyph d="M5 12h14" />
        </button>
        <button type="button" aria-label="Rotate the map left" data-rotate onClick={() => turn(30)}>
          <Glyph d="M5 5v5h5M5.5 10a7.5 7.5 0 1 1-.9 5" />
        </button>
        <button
          type="button"
          aria-label="Rotate the map right"
          data-rotate
          onClick={() => turn(-30)}
        >
          <Glyph d="M19 5v5h-5M18.5 10a7.5 7.5 0 1 0 .9 5" />
        </button>
        <button type="button" aria-label="North up" onClick={() => turn(0)}>
          <Glyph d="M8 18V6l8 12V6" />
        </button>
      </p>
      {full ? (
        <div className="ds-night-fullbar ds-night-place">
          <NightPlace
            autoFocus={find}
            onPlace={(_name, c) => {
              setPicked(null);
              engine.select(own);
              engine.map.flyTo({
                center: [c[0], c[1]],
                zoom: 10.5,
                duration: engine.still ? 0 : 2200,
              });
            }}
          />
        </div>
      ) : null}
      {/* Too narrow for the list beside the map (night.css): its size, and the way back to it. */}
      {full && count !== undefined ? (
        <p className="ds-night-fulllist ds-night-glass">
          <span>
            <strong>{count.toLocaleString('en-US')}</strong> {count === 1 ? 'record' : 'records'}
          </span>
          <button className="ds-night-btn is-primary" type="button" onClick={toggle}>
            Show list
          </button>
        </p>
      ) : null}
      <p className="ds-night-tip ds-night-tip--card" ref={tipRef} hidden aria-hidden="true">
        <strong />
        <span />
        <span />
      </p>
      <div aria-live="polite">
        {picked ? (
          <aside className="ds-night-pick ds-night-glass" aria-label="Chosen record">
            <p className="ds-night-eyebrow">
              {kindLabel(picked.kind)} · {eraLabel(picked)}
            </p>
            <h2>{picked.name}</h2>
            <p className="ds-night-note">{placedWords(picked)}</p>
            <p className="ds-night-actions">
              <Link className="ds-night-btn is-primary" href={picked.href}>
                Open the record
              </Link>
              <button className="ds-night-btn" type="button" onClick={close}>
                Close
              </button>
            </p>
          </aside>
        ) : null}
      </div>
    </>
  );
}

/** One stroke weight and one box for every map button, so each glyph sits in its button's middle. */
function Glyph({ d }: { readonly d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}
