'use client';

/**
 * The front page's camera (docs/ui/redesign-2026-12.md section 8): scroll moves it from a low
 * orbit over the country, through the decades, down to one place and along a walk between its
 * records. The scenes are complete without this (page.tsx); it adds the camera, the year, the
 * lights, the current step and the line from each caption to its place.
 *
 * Nothing is timed past the first three seconds and nothing takes the wheel. Under reduced
 * motion or "Hold still" the camera cuts from one scene to the next and nothing drifts.
 */
import React, { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { tipLines, townHref, type Light } from '../../lib/night/lights';
import { nightPadding, openingCamera } from '../../components/night/night-engine';
import {
  along,
  cameraAt,
  clamp,
  miles,
  smooth,
  yearAt,
  type Camera,
  type Stop,
} from '../../components/night/night-math';
import { useNightStage } from '../../components/night/NightStage';

void React;

/** What the reader presses on the page itself; a click there is never a click on the map. */
const PRESSABLE =
  'a, button, input, summary, label, header, footer, nav, dialog, .ds-night-card, .ds-night-ribbon';

export type JourneyStop = { readonly sceneId: string; readonly light: Light };

type Scene = {
  readonly el: HTMLElement;
  readonly card: HTMLElement | null;
  readonly light: Light | null;
  readonly inAt: number;
  readonly outAt: number;
  top: number;
  height: number;
  lastVis: string;
  lastLive: boolean | null;
  lastPointerNone: boolean | null;
};

const setText = (el: Element | null, value: string | number) => {
  if (el && el.textContent !== String(value)) el.textContent = String(value);
};

export function Journey({
  total,
  place,
  walk,
  children,
}: {
  readonly total: number;
  /** The place the journey comes down on, when it is in the release. */
  readonly place: JourneyStop | null;
  readonly walk: readonly JourneyStop[];
  readonly children: React.ReactNode;
}) {
  const { engine } = useNightStage();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const tipRef = useRef<HTMLParagraphElement | null>(null);
  const router = useRouter();
  /** Where an in-page link should land: set by the effect, read by the click handler. */
  const landRef = useRef<(id: string) => number | null>(() => null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    // A summary longer than its card gets "Read more". Without script the whole text shows. Asked
    // again when the window changes, because the number of lines a card allows changes with it.
    const measure = () => {
      for (const text of root.querySelectorAll<HTMLElement>('[data-clamp]')) {
        const more = text.nextElementSibling;
        if (!(more instanceof HTMLElement) || more.getAttribute('aria-expanded') === 'true')
          continue;
        text.classList.add('is-clamped');
        more.hidden = text.scrollHeight <= text.clientHeight + 1;
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!engine || !root) return undefined;
    const lightBy = new Map(
      [...(place ? [place] : []), ...walk].map((stop) => [stop.sceneId, stop.light]),
    );
    const scenes: Scene[] = [...root.querySelectorAll<HTMLElement>('.ds-night-scene')].map(
      (el) => ({
        el,
        card: el.querySelector<HTMLElement>('.ds-night-card'),
        light: lightBy.get(el.id) ?? null,
        inAt: Number(el.dataset.in ?? 0),
        outAt: Number(el.dataset.out ?? 0.86),
        top: 0,
        height: 0,
        lastVis: '',
        lastLive: null,
        lastPointerNone: null,
      }),
    );
    const byId = (id: string) => scenes.find((scene) => scene.el.id === id);
    const hero = byId('the-country');
    const time = byId('by-decade');
    const end = byId('near-you');
    if (!hero || !time || !end) return undefined;
    const placeScene = place ? byId(place.sceneId) : undefined;
    const walkScenes = walk.flatMap((stop) => byId(stop.sceneId) ?? []);
    const railLinks = [...root.querySelectorAll<HTMLElement>('.ds-night-rail a')];
    const yearEl = root.querySelector('[data-year]');
    const countEl = root.querySelector('[data-count]');
    const nounEl = root.querySelector('[data-count-noun]');
    const deltaEl = root.querySelector('[data-delta]');
    const totalEl = root.querySelector('[data-total]');
    const totalText = total.toLocaleString('en-US');
    // The opening count runs up from nothing. It keeps the width of the whole figure, in ems so a
    // resize cannot stale it, and the words beside it stay where they are.
    if (totalEl instanceof HTMLElement) {
      const size = Number.parseFloat(getComputedStyle(totalEl).fontSize);
      if (size > 0) {
        totalEl.style.minWidth = `${totalEl.getBoundingClientRect().width / size}em`;
      }
    }

    let camStops: Stop<Camera>[] = [];
    let yearStops: Stop<number>[] = [];
    let routeStops: Stop<number>[] = [];
    const pos = (scene: Scene, f: number) => scene.top + f * (scene.height - window.innerHeight);

    const layout = () => {
      for (const scene of scenes) {
        scene.top = scene.el.getBoundingClientRect().top + window.scrollY;
        scene.height = scene.el.offsetHeight;
      }
      const open = openingCamera();
      const z = open[2] - 0.75;
      camStops = [
        [pos(hero, 0), open],
        [pos(hero, 1), [-90, 35, z + 0.95, 47, -8]],
        [pos(time, 1), [-86.5, 35.8, z + 1.5, 52, 10]],
      ];
      if (placeScene?.light) {
        const [lng, lat] = placeScene.light.c;
        camStops.push(
          [pos(placeScene, 0.5), [lng, lat, 15.2, 78, -28]],
          [pos(placeScene, 1), [lng, lat, 15.7, 66, 18]],
        );
      }
      walkScenes.forEach((scene, n) => {
        if (!scene.light) return;
        const [lng, lat] = scene.light.c;
        const turn = 58 + n * 80;
        camStops.push(
          [pos(scene, 0.45), [lng, lat, n ? 16.4 : 16.7, n ? 64 : 66, turn]],
          [pos(scene, 1), [lng, lat, n ? 16.6 : 16.9, n ? 64 : 66, turn + 26]],
        );
      });
      const home = placeScene?.light ?? walkScenes[0]?.light;
      // The last scene pulls back over the town it walked through, or stays over the country.
      const last: Camera = home
        ? [home.c[0], home.c[1], 13, 76, 360]
        : [-86.5, 35.8, z + 1.5, 52, 10];
      camStops.push([pos(end, 0.7), last], [pos(end, 1), last]);

      yearStops = [
        [pos(hero, 0.55), 1],
        [pos(hero, 1), 0],
        [pos(time, 0.06), 0],
        [pos(time, 0.94), 1],
        [pos(time, 1), 1],
      ];

      // The walk's line is drawn as far as the stop the reader has reached.
      const routed = [placeScene, ...walkScenes].filter((scene): scene is Scene =>
        Boolean(scene?.light),
      );
      const points = routed.map((scene) => scene.light!.c);
      const lengths = points.map((point, i) => (i ? miles(points[i - 1]!, point) : 0));
      const whole = lengths.reduce((a, b) => a + b, 0) || 1;
      let run = 0;
      const share = lengths.map((length) => (run += length) / whole);
      routeStops = routed.length > 1 ? [[pos(routed[0]!, 1), 0]] : [];
      routed.slice(1).forEach((scene, i) => {
        routeStops.push([pos(scene, 0.45), share[i + 1]!], [pos(scene, 1), share[i + 1]!]);
      });
      engine.setRoute(points.length > 1 ? points : null);
    };

    landRef.current = (id) => {
      const scene = byId(id);
      return scene ? pos(scene, Math.max(0, scene.inAt) + 0.2) : null;
    };

    let cur: Camera | null = null;
    let applied = '';
    let orbitT = 0;
    let driftT = 0;
    let routeP = -1;
    let stepNow = -1;
    let active: Scene | null = null;
    const introT0 = performance.now();

    engine.whereName = () =>
      active?.light?.place ??
      (engine.map.getZoom() > 9 && placeScene?.light ? placeScene.light.place : 'United States');

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const driver = (now: number, dt: number) => {
      const y = window.scrollY;
      const still = engine.still;
      // Reduced motion cuts from stop to stop. "Hold still" freezes where the reader is: the camera
      // keeps to the scroll position and only the drift and the swing stop.
      const target = cameraAt(camStops, y, reduce);
      // Above the towns the country drifts a little; over a place the camera swings around it. A
      // swing, not a turn that keeps adding up: leaving the place never has a spin to unwind.
      const near = smooth(8, 12, target[2]);
      if (!still) {
        driftT += dt * 1000;
        orbitT += dt * 1000 * near;
      }
      target[0] += (1 - near) * 1.4 * Math.sin(driftT / 11000);
      target[4] += (1 - near) * 5 * Math.sin(driftT / 7000) + near * 26 * Math.sin(orbitT / 9000);
      if (!cur || still) cur = target;
      else {
        const k = 1 - Math.exp(-dt / 0.22);
        for (let i = 0; i < 5; i += 1) cur[i]! += (target[i]! - cur[i]!) * k;
      }
      // A camera that has not moved is not set again, so a still page costs no frames.
      const key = cur.map((n) => n.toFixed(5)).join();
      if (key !== applied) {
        applied = key;
        engine.map.jumpTo({
          center: [cur[0], cur[1]],
          zoom: cur[2],
          pitch: cur[3],
          bearing: cur[4],
          padding: nightPadding(),
        });
      }

      const [ua, ub, ut] = along(yearStops, y);
      const intro = still ? 1 : clamp((now - introT0) / 2800);
      const u = Math.min(ua + (ub - ua) * ut, intro * intro * (3 - 2 * intro));
      const year = yearAt(u);
      const lit = engine.setYear(u >= 1 ? 2100 : year);
      setText(yearEl, year);
      // With no feed there is nothing to count: the page keeps the totals the server wrote.
      if (engine.lights.length > 0) {
        setText(countEl, lit.toLocaleString('en-US'));
        setText(nounEl, lit === 1 ? 'record' : 'records');
        setText(totalEl, intro < 1 ? lit.toLocaleString('en-US') : totalText);
      }
      setText(deltaEl, engine.ribbonAt(u, year));

      let lead: Scene | null = null;
      let leadVis = 0;
      let at = 0;
      scenes.forEach((scene, i) => {
        if (y + window.innerHeight * 0.5 >= scene.top) at = i;
        const p = (y - scene.top) / (scene.height - window.innerHeight || 1);
        const vis =
          // The last caption stays while the footer scrolls in under it.
          p < -0.5 || p > Math.max(1.5, scene.outAt + 0.2)
            ? 0
            : (scene.inAt < 0 ? 1 : smooth(scene.inAt, scene.inAt + 0.12, p)) *
              (1 - smooth(scene.outAt, scene.outAt + 0.14, p));
        const visStr = vis.toFixed(3);
        if (visStr !== scene.lastVis) {
          scene.lastVis = visStr;
          scene.el.style.setProperty('--vis', visStr);
        }
        // A caption that has not arrived takes no pointer, but stays in the page for a screen
        // reader and in the tab order: focus brings its scene in (onFocusIn below).
        const pointerNone = vis < 0.02;
        if (scene.card && pointerNone !== scene.lastPointerNone) {
          scene.lastPointerNone = pointerNone;
          scene.card.style.pointerEvents = pointerNone ? 'none' : '';
        }
        const live = vis > 0.08;
        if (live !== scene.lastLive) {
          scene.lastLive = live;
          scene.el.classList.toggle('is-live', live);
        }
        if (vis > 0.3 && scene.light) {
          lead = scene;
          leadVis = vis;
        }
      });
      if (at !== stepNow) {
        stepNow = at;
        railLinks.forEach((link, i) => {
          if (i === at) link.setAttribute('aria-current', 'step');
          else link.removeAttribute('aria-current');
        });
      }
      const leading = lead as Scene | null;
      if (leading !== active) {
        active = leading;
        engine.select(leading?.light ?? null);
      }
      engine.tie(leading?.card ?? null, leading?.light ?? null, leadVis);

      if (routeStops.length > 1) {
        const [ra, rb, rt] = along(routeStops, y);
        const progress = y < routeStops[0]![0] ? 0 : ra + (rb - ra) * rt;
        if (Math.abs(progress - routeP) > 0.003) {
          routeP = progress;
          engine.setRouteProgress(progress);
        }
      }
    };

    // Tab moves through the story in order: a control in a caption that is not on screen brings
    // its scene to where the caption has arrived, so focus is never on something unseen.
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      const scene = scenes.find((candidate) => candidate.el.contains(target));
      // Only a focus the keyboard moved: a press on a caption that is fading must not jump the page.
      if (!scene || target === scene.el || !target.matches(':focus-visible')) return;
      const p = (window.scrollY - scene.top) / (scene.height - window.innerHeight || 1);
      const arrived = scene.inAt < 0 ? -Infinity : scene.inAt + 0.12;
      if (p >= arrived && p <= scene.outAt) return;
      window.scrollTo({ top: pos(scene, Math.max(0, scene.inAt) + 0.2), behavior: 'auto' });
    };
    root.addEventListener('focusin', onFocusIn);

    const relayout = () => {
      cur = null;
      // The map's padding follows the window too, so the next frame sets the camera again.
      applied = '';
      layout();
    };
    layout();
    engine.interactive(false);
    engine.setDriver(driver);
    window.addEventListener('resize', relayout);
    // A scene's height changes when a summary opens.
    const observer = new ResizeObserver(layout);
    scenes.forEach((scene) => observer.observe(scene.el));

    return () => {
      window.removeEventListener('resize', relayout);
      root.removeEventListener('focusin', onFocusIn);
      observer.disconnect();
      landRef.current = () => null;
      engine.setDriver(null);
      engine.whereName = () => 'United States';
      engine.select(null);
      engine.tie(null, null, 0);
      engine.setRoute(null);
      for (const scene of scenes) {
        scene.el.style.removeProperty('--vis');
        if (scene.card) scene.card.style.pointerEvents = '';
      }
    };
  }, [engine, place, total, walk]);

  const onClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('a[href^="#"], [data-more]');
    if (!target) return;
    if (target.matches('[data-more]')) {
      const open = target.getAttribute('aria-expanded') !== 'true';
      target.setAttribute('aria-expanded', String(open));
      target.previousElementSibling?.classList.toggle('is-clamped', !open);
      target.textContent = open ? 'Show less' : 'Read more';
      return;
    }
    // A link to a scene lands where that scene's caption has arrived, not at its first pixel.
    const id = target.getAttribute('href')!.slice(1);
    const top = landRef.current(id);
    const scene = document.getElementById(id);
    if (top === null || !scene) return;
    event.preventDefault();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches || engine?.still;
    window.scrollTo({ top, behavior: still ? 'auto' : 'smooth' });
    scene.focus({ preventScroll: true });
  };

  // The map takes no gestures here (the page scrolls over it) and the tour's own boxes pass the
  // pointer through, so the window is asked which light is under it. Anything the reader can
  // press on the page keeps its own click.
  useEffect(() => {
    if (!engine) return undefined;
    const at = (event: MouseEvent): readonly [number, number] | null => {
      if (!(event.target instanceof Element) || event.target.closest(PRESSABLE)) return null;
      const box = engine.map.getCanvas().getBoundingClientRect();
      return [event.clientX - box.left, event.clientY - box.top];
    };
    let moveRaf = 0;
    let pendingEvent: MouseEvent | null = null;
    const onMove = (event: MouseEvent) => {
      pendingEvent = event;
      if (moveRaf) return;
      moveRaf = requestAnimationFrame(() => {
        moveRaf = 0;
        const ev = pendingEvent;
        pendingEvent = null;
        if (!ev) return;
        const xy = at(ev);
        const light = xy && engine.lightAt(xy[0], xy[1], 12);
        const town = xy && !light ? engine.townAt(xy[0], xy[1]) : null;
        const tip = tipRef.current;
        document.documentElement.style.cursor = light || town ? 'pointer' : '';
        if (!tip) return;
        tip.hidden = !light && !town;
        const lines = light
          ? tipLines(light)
          : town && [
              `${town.n.toLocaleString('en-US')} ${town.n === 1 ? 'record' : 'records'}`,
              town.place,
              'Placed to the town, not to a site',
            ];
        if (!lines) return;
        lines.forEach((line, n) => {
          tip.children[n]!.textContent = line;
        });
        tip.style.transform = `translate(${Math.round(ev.clientX)}px, ${Math.round(ev.clientY)}px)`;
      });
    };
    const onPress = (event: MouseEvent) => {
      const xy = at(event);
      if (!xy) return;
      const light = engine.lightAt(xy[0], xy[1], 12);
      const town = light ? null : engine.townAt(xy[0], xy[1]);
      if (light) router.push(light.href);
      else if (town) router.push(townHref(town.place));
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('click', onPress);
    return () => {
      if (moveRaf) cancelAnimationFrame(moveRaf);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('click', onPress);
      document.documentElement.style.cursor = '';
    };
  }, [engine, router]);

  return (
    <div className="ds-night-tour" ref={rootRef} onClick={onClick}>
      {children}
      <p className="ds-night-tip ds-night-tip--card" ref={tipRef} hidden aria-hidden="true">
        <strong />
        <span />
        <span />
      </p>
    </div>
  );
}
