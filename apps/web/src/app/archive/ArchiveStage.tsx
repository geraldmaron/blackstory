'use client';

/**
 * The Archive's half of the night stage (docs/ui/redesign-2026-12.md section 8, "Archive"): the
 * list drives the map and the timeline drives the list. Every light the list does not hold goes
 * out, the camera frames the ground the list covers, the row under the pointer or the keyboard
 * is the light the stage picks out, and a step of the timeline is that decade as a filter.
 *
 * The map is the reader's to steer here: drag it, zoom it, and press a light to reach its row (or
 * its record, when the row is on another page of the list). A wheel or one finger still scrolls
 * the page; zooming takes Ctrl or two fingers (MapLibre's cooperative gestures).
 *
 * The timeline is a pointer's shortcut. The same choice is the Era menu in the toolbar, which is
 * the keyboard's and a screen reader's way to it.
 */
import React, { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { PlaceControl } from '../../components/map-experience/PlaceControl';
import { askNear } from '../../components/night/night-readout';
import { NightHold } from '../../components/night/NightHold';
import { useNightStage } from '../../components/night/NightStage';

void React;

export type ArchiveStageProps = {
  /** Every record the list holds, or null when it holds the whole archive. */
  readonly ids: readonly string[] | null;
  /** One address for each step of the timeline, in its order: the same list in that span. */
  readonly decadeHrefs: readonly string[];
  /** The span the list is already narrowed to, as start years. */
  readonly span: readonly [first: number, last: number] | null;
};

export function ArchiveStage({ ids, decadeHrefs, span }: ArchiveStageProps) {
  const { engine, lights } = useNightStage();
  const router = useRouter();

  const held = useMemo(() => {
    if (!ids || !lights) return null;
    const set = new Set(ids);
    return { set, lights: lights.filter((light) => set.has(light.id)) };
  }, [ids, lights]);

  const bounds = useMemo(() => {
    if (!held || held.lights.length === 0) return null;
    // The ground most of the list stands on: one record in Alaska does not pull the frame off
    // the other thousand.
    const mid = (values: number[]) => {
      values.sort((a, b) => a - b);
      const cut = Math.floor(values.length * 0.04);
      return [values[cut]!, values[values.length - 1 - cut]!] as const;
    };
    const [west, east] = mid(held.lights.map((light) => light.c[0]));
    const [south, north] = mid(held.lights.map((light) => light.c[1]));
    return [west, south, east, north] as const;
  }, [held]);

  useEffect(() => {
    if (!engine || !lights) return undefined;
    const era = span ? { first: span[0], last: span[1] } : null;
    engine.only(held?.set ?? null);
    engine.showEra(era);
    engine.decadeInput((bucket) => {
      const href = decadeHrefs[bucket];
      if (href) router.push(href);
    });

    engine.interactive(true);
    engine.map.cooperativeGestures.enable();
    engine.onPick = (light) => {
      if (held && !held.set.has(light.id)) return;
      const row = document.querySelector<HTMLElement>(`[data-record-id="${CSS.escape(light.id)}"]`);
      if (!row) return router.push(light.href);
      row.scrollIntoView({ block: 'center', behavior: engine.still ? 'auto' : 'smooth' });
      row.focus({ preventScroll: true });
    };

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
      engine.select(light);
      // The row's light, where the reader can see which one it is. Not while the band is off
      // the window, and never as a flight under "Hold still".
      if (engine.asleep) return;
      engine.map.easeTo({
        center: [light.c[0], light.c[1]],
        zoom: Math.max(engine.map.getZoom(), 6.2),
        duration: engine.still ? 0 : 900,
      });
    };
    const onLeave = (event: Event) => {
      if (!rowLight(event.target) || rowLight((event as FocusEvent).relatedTarget)) return;
      engine.select(null);
      engine.showEra(era);
    };
    document.addEventListener('pointerover', onEnter);
    document.addEventListener('focusin', onEnter);
    document.addEventListener('pointerout', onLeave);
    document.addEventListener('focusout', onLeave);
    return () => {
      document.removeEventListener('pointerover', onEnter);
      document.removeEventListener('focusin', onEnter);
      document.removeEventListener('pointerout', onLeave);
      document.removeEventListener('focusout', onLeave);
      engine.onPick = null;
      engine.map.cooperativeGestures.disable();
      engine.interactive(false);
      engine.decadeInput(null);
      engine.only(null);
      engine.showEra(null);
    };
  }, [engine, lights, held, span?.[0], span?.[1], decadeHrefs, router]);

  return <NightHold bounds={bounds} />;
}

/** A typed place, or the reader's own position, opens Nearby on it without leaving by the menu. */
export function ArchivePlace() {
  const router = useRouter();
  return (
    <div className="ds-night-place ds-records__place">
      <PlaceControl
        catalogFeatures={[]}
        offersRecords={false}
        placed={false}
        radiusId="all"
        onRadiusChange={() => undefined}
        onLocate={() => {
          askNear({ kind: 'locate' });
          router.push('/near');
        }}
        onResolved={(resolved) => {
          if (resolved.kind !== 'place') return;
          const { lat, lng } = resolved.target.viewport;
          askNear({
            kind: 'place',
            name: resolved.target.label,
            c: [lng, lat],
            note: 'Nearest to the place you typed first.',
          });
          router.push('/near');
        }}
      />
    </div>
  );
}
