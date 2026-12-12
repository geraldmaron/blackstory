'use client';

/**
 * A chapter's hand on the map. A chapter is told in dated sections, so reading is what moves
 * time: the map lights only the records whose history had begun by the year the reader is in,
 * and more come on with each section. When a section cites a record that has a
 * place, the camera goes there and comes back to the country when the chapter moves on.
 *
 * It reads the rendered chapter: a dated section is an `h2.ds-story-h2--dated` whose id opens
 * with its year, and a cited record is a link to `/entity/{id}` or a map block (`#map-{id}`).
 * With no stage (no WebGL) it does nothing and the chapter is a document.
 */
import { useEffect, useState } from 'react';
import { ZOOM_BY_RANK } from './NightHold';
import { isPhone, openingCamera } from './night-engine';
import { useNightStage } from './NightStage';
import type { Light } from '../../lib/night/lights';

const TODAY = 2100;
/** How far down the window the line being read sits. */
const READ_AT = 0.5;

type Stop = { readonly el: HTMLElement; readonly year: number; readonly light: Light | null };

export function StoryTravel() {
  const { engine } = useNightStage();
  const [now, setNow] = useState<{ year: number; lit: number; place: string } | null>(null);

  useEffect(() => {
    if (!engine) return undefined;
    const sheet = document.querySelector<HTMLElement>('.ds-story .ds-night-doc__sheet');
    const heads = [...document.querySelectorAll<HTMLElement>('.ds-story-h2--dated')];
    if (!sheet || heads.length === 0) return undefined;
    const byId = new Map(engine.lights.map((light) => [light.id, light]));

    const stops: Stop[] = heads.map((el, i) => {
      const year = Number.parseInt(/^\d{4}/.exec(el.id)?.[0] ?? '', 10);
      // The section's own ground: every node from its heading to the next one.
      let light: Light | null = null;
      const end = heads[i + 1] ?? null;
      const range = document.createRange();
      range.setStartAfter(el);
      if (end) range.setEndBefore(end);
      else range.setEndAfter(sheet.lastChild ?? sheet);
      for (const node of sheet.querySelectorAll<HTMLElement>('a[href^="/entity/"], [id^="map-"]')) {
        if (!range.intersectsNode(node) || node.closest('#story-records')) continue;
        const id =
          node instanceof HTMLAnchorElement
            ? decodeURIComponent(node.pathname.slice('/entity/'.length))
            : node.id.slice('map-'.length);
        light = byId.get(id) ?? null;
        if (light) break;
      }
      return { el, year: Number.isFinite(year) ? year : TODAY, light };
    });

    // The map's room: beside the page on a wide window, in the band above it otherwise.
    const padding = () => {
      const beside = sheet.getBoundingClientRect().right < window.innerWidth - 240;
      const band = document.querySelector<HTMLElement>('.ds-story .ds-night-doc__top');
      const under = Math.max(0, window.innerHeight - (band?.offsetHeight ?? 0));
      return {
        top: beside ? 96 : 64,
        right: 0,
        left: beside ? Math.round(sheet.getBoundingClientRect().right) : 0,
        // 44 more below the band: the year's strip covers the map's foot there.
        bottom: beside ? 120 : Math.min(under + 44, window.innerHeight - 192),
      };
    };
    const [lng, lat, zoom, pitch, bearing] = openingCamera();
    const country = { center: [lng, lat] as [number, number], zoom, pitch, bearing };

    engine.asleep = false;
    engine.interactive(false);
    engine.select(null);
    engine.whereName = () => 'United States';
    engine.map.jumpTo({ ...country, padding: padding() });

    let at: Light | null = null;
    let shownYear = -1;
    let frame = 0;
    const read = () => {
      frame = 0;
      const line = window.innerHeight * READ_AT;
      const tops = stops.map((stop) => stop.el.getBoundingClientRect().top);
      let i = -1;
      while (i + 1 < stops.length && tops[i + 1]! <= line) i += 1;
      const past = sheet.querySelector('#sources')?.getBoundingClientRect().top ?? Infinity;

      // Above the first section and past the last, the country is as it is today. Inside one,
      // the year is the section's own, the one printed over it.
      const year = i >= 0 && past > line ? stops[i]!.year : TODAY;
      const lit = engine.setYear(year);
      engine.ribbonAt(year >= TODAY ? 1 : Math.min(0.999, Math.max(0, (year - 1600) / 430)), year);

      const light = i >= 0 && past > line ? stops[i]!.light : null;
      if (light !== at) {
        at = light;
        engine.select(light);
        // A phone below its band has no map in view to move.
        const view = light
          ? {
              center: [light.c[0], light.c[1]] as [number, number],
              zoom: Math.min(ZOOM_BY_RANK[light.rank] ?? 11.8, 11.5),
              pitch: 56,
              bearing: 12,
            }
          : country;
        if (engine.still) engine.map.jumpTo({ ...view, padding: padding() });
        else engine.map.flyTo({ ...view, padding: padding(), duration: 2600, curve: 1.3 });
      }
      if (year !== shownYear) {
        shownYear = year;
        setNow({ year, lit, place: light ? `${light.name}, ${light.place}` : '' });
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    const onResize = () => {
      engine.map.easeTo({ padding: padding(), duration: engine.still || isPhone() ? 0 : 400 });
      onScroll();
    };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      engine.setYear(TODAY);
      engine.ribbonAt(1, TODAY);
      engine.select(null);
    };
  }, [engine]);

  // Said in the chapter itself; this is the same thing for the eye, so it is kept from readers.
  return now && now.year < TODAY ? (
    <p className="ds-story-now" aria-hidden="true">
      <strong>{now.year}</strong>
      <span>
        {now.lit.toLocaleString('en-US')} {now.lit === 1 ? 'record' : 'records'} had begun by then
      </span>
      {now.place ? <em>{now.place}</em> : null}
    </p>
  ) : null;
}
