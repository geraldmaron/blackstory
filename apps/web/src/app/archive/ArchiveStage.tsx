'use client';

/**
 * The Archive's half of the night stage (docs/ui/redesign-2026-12.md section 8, "Archive"): the
 * list drives the map and the timeline drives the list. Every light the list does not hold goes
 * out, the camera frames the ground the list covers, the row under the pointer or the keyboard
 * is the light the stage picks out, and a step of the timeline is that decade as a filter.
 *
 * A filter is a link to the same page; it is followed without a reload, so the map stays up and
 * the reader sees which lights the choice kept.
 *
 * The timeline is a pointer's shortcut. The same choice is the Era menu in the toolbar, which is
 * the keyboard's and a screen reader's way to it.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { KindMark } from '../../components/night/NightCloth';
import { PLACE_EVENT } from '../../components/night/NightPlace';
import { spelled } from '../../lib/night/place-suggest';
import {
  eraLabel,
  kindLabel,
  lightBounds,
  proofLabel,
  RANK_PRECISION,
  type Light,
} from '../../lib/night/lights';
import { precisionInWords } from '../../lib/map-experience/geo-precision';
import { useRouter } from 'next/navigation';
import { NightHold } from '../../components/night/NightHold';
import { useNightStage } from '../../components/night/NightStage';

void React;

export type ArchiveStageProps = {
  /** Every record the list holds, or null when it holds the whole archive. */
  readonly ids: readonly string[] | null;
  /** How many records the list holds, placed on the map or not. */
  readonly matched: number;
  /** One address for each step of the timeline, in its order: the same list in that span. */
  readonly decadeHrefs: readonly string[];
  /** The span the list is already narrowed to, as start years. */
  readonly span: readonly [first: number, last: number] | null;
};

/** The most rows the in-view list draws; past it the reader zooms in. */
const IN_VIEW = 60;

export function ArchiveStage({ ids, matched, decadeHrefs, span }: ArchiveStageProps) {
  const { engine, lights } = useNightStage();
  const router = useRouter();

  const held = useMemo(() => {
    if (!ids || !lights) return null;
    const set = new Set(ids);
    return { set, lights: lights.filter((light) => set.has(light.id)) };
  }, [ids, lights]);

  const bounds = useMemo(() => (held ? lightBounds(held.lights) : null), [held]);

  useEffect(() => {
    if (!engine || !lights) return undefined;
    const era = span ? { first: span[0], last: span[1] } : null;
    engine.only(held?.set ?? null);
    engine.showEra(era);
    engine.decadeInput((bucket) => {
      const href = decadeHrefs[bucket];
      if (href) router.push(href);
    });

    // A filter, a chip, a page or a view is the same page again: go there without reloading, so
    // the map stays lit and only the lights that leave the list go out.
    const onLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(link instanceof HTMLAnchorElement) || link.target || link.origin !== location.origin)
        return;
      if (link.pathname !== '/archive') return;
      event.preventDefault();
      // An open filter menu closes with the choice, as it did when the page reloaded.
      link.closest<HTMLElement>('[popover]')?.hidePopover();
      router.push(link.pathname + link.search, { scroll: false });
    };
    document.addEventListener('click', onLink);

    const byId = new Map(lights.map((light) => [light.id, light]));
    const rowLight = (target: EventTarget | null) => {
      const id =
        target instanceof Element
          ? target.closest<HTMLElement>('[data-record-id]')?.dataset.recordId
          : undefined;
      return (id && byId.get(id)) || null;
    };
    const onEnter = (event: Event) => {
      const light = rowLight(event.target);
      if (!light || engine.selected === light) return;
      // Hover and focus highlight the pin on the map without moving the camera.
      // Camera movement is always an explicit reader action (pin click or "Show on map").
      engine.select(light);
    };
    const onLeave = (event: Event) => {
      if (!rowLight(event.target) || rowLight((event as FocusEvent).relatedTarget)) return;
      const selectedId = document.querySelector<HTMLElement>('main.ds-records')?.dataset.selectedId;
      engine.select((selectedId && byId.get(selectedId)) || null);
      engine.showEra(era);
    };
    const onRecordClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const row =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>('[data-record-id]')
          : null;
      const id = row?.dataset.recordId;
      if (!id) return;
      const light = byId.get(id);
      if (!light) return;
      // Plain click on a list row selects the entity, flies the map to its precision-honest zoom,
      // and opens the bottom exhibit dock. On mobile (< 64rem) where the list owns the screen,
      // reveal the map behind the dock so the pin is unobstructed above the summary sheet.
      event.preventDefault();
      const main = document.querySelector<HTMLElement>('main.ds-records');
      if (window.innerWidth < 1024 && main?.dataset.drawerCollapsed !== 'true') {
        window.dispatchEvent(
          new CustomEvent('bs-archive-set-drawer', {
            detail: { collapsed: true, fromListPick: true },
          }),
        );
      }
      engine.onPick?.(light);
    };
    document.addEventListener('pointerover', onEnter);
    document.addEventListener('focusin', onEnter);
    document.addEventListener('pointerout', onLeave);
    document.addEventListener('focusout', onLeave);
    document.addEventListener('click', onRecordClick);
    return () => {
      document.removeEventListener('pointerover', onEnter);
      document.removeEventListener('focusin', onEnter);
      document.removeEventListener('pointerout', onLeave);
      document.removeEventListener('focusout', onLeave);
      document.removeEventListener('click', onRecordClick);
      document.removeEventListener('click', onLink);
      engine.decadeInput(null);
      engine.only(null);
      engine.showEra(null);
    };
  }, [engine, lights, held, span?.[0], span?.[1], decadeHrefs, router]);

  // What the map shows, once the reader has moved it: the list follows the view until they ask
  // for the whole list back. A new filter starts from the whole list again.
  const [view, setView] = useState<{
    readonly shown: readonly Light[];
    readonly n: number;
    /** A town picked in the place field: the list is its records, not the view. */
    readonly town?: string;
  } | null>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.querySelector<HTMLElement>('.ds-records__inview')), []);
  useEffect(() => setView(null), [held]);
  useEffect(() => {
    if (!engine || !lights) return undefined;
    let armed = false;
    const arm = (event: Event) => {
      const town = (event as CustomEvent<string>).detail;
      if (!town) {
        armed = true;
        return;
      }
      const shown = (held?.lights ?? lights)
        .filter((light) => spelled(light.place) === town)
        .sort((a, b) => a.name.localeCompare(b.name));
      setView({ shown, n: shown.length, town });
    };
    const onMoved = (event: { originalEvent?: unknown }) => {
      if (!event.originalEvent && !armed) return;
      armed = false;
      const map = engine.map;
      // The whole country in view is the whole list: nothing to narrow.
      if (map.getZoom() < 4.2) return setView(null);
      const pad = map.getPadding();
      const box = map.getCanvas().getBoundingClientRect();
      const left = Number(pad.left) || 0;
      const top = Number(pad.top) || 0;
      const right = box.width - (Number(pad.right) || 0);
      const bottom = box.height - (Number(pad.bottom) || 0);
      const mid = { x: (left + right) / 2, y: (top + bottom) / 2 };
      const inside: { light: Light; d: number }[] = [];
      for (const light of held?.lights ?? lights) {
        const at = map.project([light.c[0], light.c[1]]);
        if (at.x < left || at.x > right || at.y < top || at.y > bottom) continue;
        inside.push({ light, d: (at.x - mid.x) ** 2 + (at.y - mid.y) ** 2 });
      }
      inside.sort((a, b) => a.d - b.d);
      setView({ shown: inside.slice(0, IN_VIEW).map((entry) => entry.light), n: inside.length });
    };
    engine.map.on('moveend', onMoved);
    window.addEventListener(PLACE_EVENT, arm);
    return () => {
      engine.map.off('moveend', onMoved);
      window.removeEventListener(PLACE_EVENT, arm);
    };
  }, [engine, lights, held]);
  useEffect(() => {
    const main = document.querySelector<HTMLElement>('.ds-records');
    main?.toggleAttribute('data-inview', !!view);
    window.dispatchEvent(
      new CustomEvent('bs-archive-inview-count', {
        detail: view ? { n: view.n, town: view.town } : { n: null },
      }),
    );
    return () => {
      main?.removeAttribute('data-inview');
      window.dispatchEvent(new CustomEvent('bs-archive-inview-count', { detail: { n: null } }));
    };
  }, [view]);

  return (
    <>
      <NightHold bounds={bounds} filters split count={matched} />
      {slot && view
        ? createPortal(
            <section className="ds-records-view" aria-labelledby="records-view-title">
              <div className="ds-records-view__bar">
                <h2 id="records-view-title" className="ds-records-view__count" aria-live="polite">
                  <strong>{view.n.toLocaleString('en-US')}</strong>{' '}
                  {view.n === 1 ? 'record' : 'records'} {view.town ? `in ${view.town}` : 'in view'}
                </h2>
                <button type="button" className="ds-night-btn" onClick={() => setView(null)}>
                  Whole list
                </button>
              </div>
              {view.n > view.shown.length ? (
                <p className="ds-records-view__more">
                  The {view.shown.length} nearest the middle of the map. Zoom in for the rest.
                </p>
              ) : null}
              {view.n === 0 ? (
                <p className="ds-records-view__more">No records here. Zoom out or move the map.</p>
              ) : (
                <ol className="ds-night-rows">
                  {view.shown.map((light) => (
                    <li key={light.id} className="ds-night-rows__item">
                      <Link
                        className="ds-night-row"
                        href={light.href}
                        prefetch={false}
                        data-record-id={light.id}
                      >
                        <KindMark kind={light.kind} />
                        <span className="ds-night-row__head">
                          <b>{light.name}</b>
                          <span className="ds-night-row__era">{eraLabel(light)}</span>
                        </span>
                        <small>
                          {kindLabel(light.kind)} · {light.place}
                        </small>
                        <span className="ds-night-row__proof">
                          {proofLabel(light)} ·{' '}
                          {precisionInWords(RANK_PRECISION[light.rank] ?? 'city')}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </section>,
            slot,
          )
        : null}
    </>
  );
}
