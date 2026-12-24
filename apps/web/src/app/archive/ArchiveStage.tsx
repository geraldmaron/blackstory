'use client';

/**
 * The Archive's half of the night stage: the list drives the map, the timeline drives the list,
 * and an active spatial anchor ("Near me" or a typed place) ranks the Archive's matching records
 * by distance using standard `RecordRow` cards with full thumbnails, summaries, grades, and
 * filters intact.
 *
 * Precision honesty (P-03): numeric distance badges appear only on sited records (`site`,
 * `campus`, `neighborhood`). `city` and `county` records appear separately under "Also on the
 * record in [Place]" with no mileage.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { onNearRequest } from '../../components/night/night-readout';
import { NightHold } from '../../components/night/NightHold';
import { PLACE_EVENT } from '../../components/night/NightPlace';
import { useNightStage } from '../../components/night/NightStage';
import {
  exploreRadiusPresetById,
  mapBoundsForRadius,
} from '../../lib/map-experience/explore-place-radius';
import type { PinPhotoView } from '../../lib/map-experience/entity-photo-index';
import { lightBounds, type Light } from '../../lib/night/lights';
import {
  fallbackRecordRowFromLight,
  formatSpatialDistance,
  rankSpatialLights,
} from '../../lib/night/spatial-archive';
import type { RecordsRow } from '../../lib/records/build-records-index';
import { RecordList, RecordRow } from '../records/RecordRow';
import { ArchiveSpatialBar } from './ArchiveSpatialBar';
import {
  clearSpatialAnchor,
  setSpatialAnchor,
  triggerSpatialLocate,
  useArchiveSpatialState,
} from './archive-spatial-state';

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
  /** Active Archive search term, forwarded into `RecordRow` highlighting. */
  readonly query?: string;
  /** Server-rendered rows already in hand, used immediately without extra fetches. */
  readonly initialRows?: readonly RecordsRow[];
  /** Server-rendered photo URLs already in hand. */
  readonly initialPhotos?: Readonly<Record<string, string>>;
};

/** The most rows the map-pan in-view list draws; past it the reader zooms in. */
const IN_VIEW = 60;
/** Page step for spatial Archive results (no 8-row cap; reader can expand through every match). */
const SPATIAL_PAGE_STEP = 50;
const HYDRATE_BATCH_SIZE = 100;

export function ArchiveStage({
  ids,
  matched,
  decadeHrefs,
  span,
  query = '',
  initialRows = [],
  initialPhotos = {},
}: ArchiveStageProps) {
  const { engine, lights, feedFailed } = useNightStage();
  const router = useRouter();
  const spatial = useArchiveSpatialState();
  const { anchor, radiusId, activationId } = spatial;

  const [drawerCollapsed, setDrawerCollapsed] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(SPATIAL_PAGE_STEP);
  const [alsoLimit, setAlsoLimit] = useState(SPATIAL_PAGE_STEP);
  const [hydratedRows, setHydratedRows] = useState<Readonly<Record<string, RecordsRow>>>(() =>
    Object.fromEntries(initialRows.map((row) => [row.id, row])),
  );
  const [hydratedPhotos, setHydratedPhotos] = useState<Readonly<Record<string, string>>>(() => ({
    ...initialPhotos,
  }));
  const fetchedRowIdsRef = useRef(new Set<string>(initialRows.map((row) => row.id)));
  const fetchedPhotoIdsRef = useRef(new Set<string>(Object.keys(initialPhotos)));

  // Merge new SSR rows/photos whenever filters or pagination update.
  useEffect(() => {
    if (initialRows.length > 0) {
      setHydratedRows((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const row of initialRows) {
          fetchedRowIdsRef.current.add(row.id);
          if (next[row.id] !== row) {
            next[row.id] = row;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }
    const photoKeys = Object.keys(initialPhotos);
    if (photoKeys.length > 0) {
      setHydratedPhotos((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const key of photoKeys) {
          fetchedPhotoIdsRef.current.add(key);
          const url = initialPhotos[key];
          if (url && next[key] !== url) {
            next[key] = url;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }
  }, [initialRows, initialPhotos]);

  // Reset pagination step whenever the spatial anchor or radius changes.
  useEffect(() => {
    setVisibleLimit(SPATIAL_PAGE_STEP);
    setAlsoLimit(SPATIAL_PAGE_STEP);
  }, [activationId, radiusId]);

  // Listen to Archive drawer collapse state so the persistent spatial bar stays reachable in Map mode.
  useEffect(() => {
    const sync = () => {
      const main = document.querySelector<HTMLElement>('main.ds-records');
      setDrawerCollapsed(main?.dataset.drawerCollapsed === 'true');
    };
    sync();
    const onDrawerState = (event: Event) => {
      const detail = (event as CustomEvent<{ collapsed?: boolean }>).detail;
      if (detail && typeof detail.collapsed === 'boolean') {
        setDrawerCollapsed(detail.collapsed);
      } else {
        sync();
      }
    };
    window.addEventListener('bs-archive-drawer-state', onDrawerState);
    return () => window.removeEventListener('bs-archive-drawer-state', onDrawerState);
  }, []);

  // Handle "Near me" and "Explore [Place]" handoffs directly inside the unified Archive.
  useEffect(
    () =>
      onNearRequest((request) => {
        if (request.kind === 'locate') {
          void triggerSpatialLocate();
          return;
        }
        setSpatialAnchor({
          center: request.c,
          label: request.name,
          source: 'town',
          townName: request.name,
          ...(request.note ? { note: request.note } : {}),
          ...(request.from ? { fromId: request.from } : {}),
        });
      }),
    [],
  );

  const held = useMemo(() => {
    if (!ids || !lights) return null;
    const set = new Set(ids);
    return { set, lights: lights.filter((light) => set.has(light.id)) };
  }, [ids, lights]);

  const activeLights = held?.lights ?? lights;

  const spatialResult = useMemo(() => {
    if (!anchor || !activeLights) return null;
    return rankSpatialLights(activeLights, anchor, radiusId);
  }, [anchor, activeLights, radiusId]);

  const effectiveOnlySet = useMemo(() => {
    if (spatialResult && spatialResult.radiusMiles !== null) {
      const next = new Set<string>();
      for (const entry of spatialResult.sited) next.add(entry.light.id);
      for (const light of spatialResult.also) next.add(light.id);
      return next;
    }
    return held?.set ?? null;
  }, [held, spatialResult]);

  const bounds = useMemo(() => {
    if (anchor) return null;
    return held ? lightBounds(held.lights) : null;
  }, [anchor, held]);

  useEffect(() => {
    if (!engine || !lights) return undefined;
    const era = span ? { first: span[0], last: span[1] } : null;
    engine.only(effectiveOnlySet);
    engine.showEra(era);
    engine.setMe(anchor?.source === 'device' ? anchor.center : null);
    engine.whereName = () => anchor?.label ?? 'United States';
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
      // and opens the bottom exhibit dock.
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
      engine.setMe(null);
      engine.whereName = () => 'United States';
    };
  }, [engine, lights, effectiveOnlySet, anchor, span?.[0], span?.[1], decadeHrefs, router]);

  // Frame the map cleanly when a spatial anchor or radius changes.
  useEffect(() => {
    if (!engine || !anchor) return;
    engine.orbiting = false;
    const preset = exploreRadiusPresetById(radiusId);
    const animate = !engine.still;
    const duration = animate ? 1200 : 0;
    try {
      if (preset.meters !== null) {
        const [west, south, east, north] = mapBoundsForRadius(
          { lat: anchor.center[1], lng: anchor.center[0] },
          preset.meters,
        );
        engine.map.fitBounds(
          [
            [west, south],
            [east, north],
          ],
          { padding: 48, maxZoom: 14.5, pitch: 0, bearing: 0, duration, animate },
        );
      } else {
        engine.map.flyTo({
          center: [anchor.center[0], anchor.center[1]],
          zoom: anchor.source === 'device' ? 12.5 : 11,
          pitch: 0,
          bearing: 0,
          duration,
          animate,
        });
      }
    } catch {
      engine.map.jumpTo({
        center: [anchor.center[0], anchor.center[1]],
        zoom: 11,
        pitch: 0,
        bearing: 0,
      });
    }
  }, [engine, anchor, radiusId, activationId]);

  // What the map shows when the reader pans manually without a spatial anchor.
  const [view, setView] = useState<{
    readonly shown: readonly Light[];
    readonly n: number;
  } | null>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.querySelector<HTMLElement>('.ds-records__inview')), []);
  useEffect(() => setView(null), [held, anchor]);
  useEffect(() => {
    if (!engine || !lights || anchor) return undefined;
    let armed = false;
    const arm = () => {
      armed = true;
    };
    const onMoved = (event: { originalEvent?: unknown }) => {
      if (!event.originalEvent && !armed) return;
      armed = false;
      const map = engine.map;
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
  }, [engine, lights, held, anchor]);

  const visibleLights = useMemo(() => {
    if (spatialResult) {
      const sitedSlice =
        spatialResult.sited.length > 0
          ? spatialResult.sited.slice(0, visibleLimit).map((entry) => entry.light)
          : spatialResult.nearestOutside.map((entry) => entry.light);
      const alsoSlice = spatialResult.also.slice(0, alsoLimit);
      return [...sitedSlice, ...alsoSlice];
    }
    return view ? view.shown : [];
  }, [spatialResult, visibleLimit, alsoLimit, view]);

  // Batch-hydrate full `RecordsRow` metadata and thumbnails for visible spatial / in-view records.
  useEffect(() => {
    if (visibleLights.length === 0) return undefined;
    const missingRowIds = visibleLights
      .map((light) => light.id)
      .filter((id) => !fetchedRowIdsRef.current.has(id))
      .slice(0, HYDRATE_BATCH_SIZE);
    const missingPhotoIds = visibleLights
      .map((light) => light.id)
      .filter((id) => !fetchedPhotoIdsRef.current.has(id))
      .slice(0, HYDRATE_BATCH_SIZE);
    if (missingRowIds.length === 0 && missingPhotoIds.length === 0) return undefined;

    const controller = new AbortController();
    if (missingRowIds.length > 0) {
      missingRowIds.forEach((id) => fetchedRowIdsRef.current.add(id));
      void fetch(`/atlas/lights?ids=${encodeURIComponent(missingRowIds.join(','))}`, {
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error('rows'))))
        .then((body: { records?: Readonly<Record<string, RecordsRow>> }) => {
          if (!body.records) return;
          setHydratedRows((prev) => ({ ...prev, ...body.records }));
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            missingRowIds.forEach((id) => fetchedRowIdsRef.current.delete(id));
          }
        });
    }
    if (missingPhotoIds.length > 0) {
      missingPhotoIds.forEach((id) => fetchedPhotoIdsRef.current.add(id));
      void fetch(`/atlas/photos?ids=${encodeURIComponent(missingPhotoIds.join(','))}`, {
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error('photos'))))
        .then((body: Readonly<Record<string, PinPhotoView>>) => {
          const urls: Record<string, string> = {};
          for (const [id, photo] of Object.entries(body)) {
            if (photo?.url) urls[id] = photo.url;
          }
          if (Object.keys(urls).length > 0) {
            setHydratedPhotos((prev) => ({ ...prev, ...urls }));
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            missingPhotoIds.forEach((id) => fetchedPhotoIdsRef.current.delete(id));
          }
        });
    }
    return () => controller.abort();
  }, [visibleLights]);

  const activeOverride = Boolean(anchor || view);
  const spatialCount = spatialResult
    ? spatialResult.sited.length + spatialResult.also.length
    : null;

  useEffect(() => {
    const main = document.querySelector<HTMLElement>('.ds-records');
    main?.toggleAttribute('data-inview', activeOverride);
    const detail = anchor
      ? { n: spatialCount, town: anchor.label }
      : view
        ? { n: view.n }
        : { n: null };
    window.dispatchEvent(new CustomEvent('bs-archive-inview-count', { detail }));
    return () => {
      main?.removeAttribute('data-inview');
      window.dispatchEvent(new CustomEvent('bs-archive-inview-count', { detail: { n: null } }));
    };
  }, [activeOverride, anchor, spatialCount, view]);

  const rowFor = (light: Light): RecordsRow =>
    hydratedRows[light.id] ?? fallbackRecordRowFromLight(light);

  const preset = exploreRadiusPresetById(radiusId);

  return (
    <>
      <NightHold bounds={bounds} filters split count={spatialCount ?? matched} />

      {/* Persistent compact spatial bar in Map mode when the Archive drawer is collapsed. */}
      {drawerCollapsed ? (
        <div className="ds-archive-map-bar" role="region" aria-label="Search nearby on the map">
          <ArchiveSpatialBar variant="map" />
        </div>
      ) : null}

      {slot && anchor
        ? createPortal(
            <section
              className="ds-records-view ds-spatial-results"
              aria-labelledby="spatial-view-title"
            >
              <div className="ds-records-view__bar ds-spatial-header">
                <div className="ds-spatial-header__copy">
                  <p className="ds-spatial-header__kicker">Nearby</p>
                  <h2 id="spatial-view-title" className="ds-records-view__count" aria-live="polite">
                    {anchor.label}
                  </h2>
                  {anchor.note ? <p className="ds-spatial-header__note">{anchor.note}</p> : null}
                </div>
                <button type="button" className="ds-night-btn" onClick={() => clearSpatialAnchor()}>
                  Clear location
                </button>
              </div>

              {feedFailed ? (
                <p className="ds-place__alert" role="alert">
                  The map records did not load. Reload the page to try again.
                </p>
              ) : !spatialResult ? (
                <p className="ds-records-view__more" role="status">
                  Loading nearby records...
                </p>
              ) : (
                <>
                  <p className="ds-spatial-summary" aria-live="polite">
                    {spatialResult.sited.length > 0 ? (
                      <>
                        <strong>{spatialResult.sited.length.toLocaleString('en-US')}</strong>{' '}
                        {spatialResult.sited.length === 1 ? 'sited record' : 'sited records'}
                        {preset.meters !== null ? ` within ${preset.statusLabel}` : ''}, nearest
                        first.
                      </>
                    ) : preset.meters !== null ? (
                      <>
                        Nothing documented within {preset.statusLabel} of {anchor.label} yet.
                        {spatialResult.nearestOutside.length > 0
                          ? ` Nearest on the record is ${formatSpatialDistance(spatialResult.nearestOutside[0]!.miles)} away.`
                          : ''}
                      </>
                    ) : (
                      <>No sited records match the current filters.</>
                    )}
                  </p>

                  {spatialResult.sited.length > 0 ? (
                    <>
                      <RecordList ordered>
                        {spatialResult.sited.slice(0, visibleLimit).map((entry) => (
                          <RecordRow
                            key={entry.light.id}
                            row={rowFor(entry.light)}
                            query={query}
                            photoUrl={hydratedPhotos[entry.light.id]}
                            distanceLabel={formatSpatialDistance(entry.miles)}
                          />
                        ))}
                      </RecordList>
                      {spatialResult.sited.length > visibleLimit ? (
                        <div className="ds-spatial-more">
                          <button
                            type="button"
                            className="ds-night-btn"
                            onClick={() => setVisibleLimit((prev) => prev + SPATIAL_PAGE_STEP)}
                          >
                            Show more records (
                            {(spatialResult.sited.length - visibleLimit).toLocaleString('en-US')}{' '}
                            remaining)
                          </button>
                        </div>
                      ) : null}
                    </>
                  ) : spatialResult.nearestOutside.length > 0 ? (
                    <>
                      <p className="ds-spatial-section-kicker">Nearest on the record</p>
                      <RecordList ordered>
                        {spatialResult.nearestOutside.map((entry) => (
                          <RecordRow
                            key={entry.light.id}
                            row={rowFor(entry.light)}
                            query={query}
                            photoUrl={hydratedPhotos[entry.light.id]}
                            distanceLabel={formatSpatialDistance(entry.miles)}
                          />
                        ))}
                      </RecordList>
                    </>
                  ) : null}

                  {spatialResult.also.length > 0 ? (
                    <section className="ds-spatial-also" aria-labelledby="spatial-also-title">
                      <h3 id="spatial-also-title" className="ds-spatial-section-kicker">
                        Also on the record in {spatialResult.alsoPlaceLabel}
                      </h3>
                      <p className="ds-spatial-also__note">
                        Placed at the city or county, so no distance is shown.
                      </p>
                      <RecordList ordered={false}>
                        {spatialResult.also.slice(0, alsoLimit).map((light) => (
                          <RecordRow
                            key={light.id}
                            row={rowFor(light)}
                            query={query}
                            photoUrl={hydratedPhotos[light.id]}
                          />
                        ))}
                      </RecordList>
                      {spatialResult.also.length > alsoLimit ? (
                        <div className="ds-spatial-more">
                          <button
                            type="button"
                            className="ds-night-btn"
                            onClick={() => setAlsoLimit((prev) => prev + SPATIAL_PAGE_STEP)}
                          >
                            Show more in {spatialResult.alsoPlaceLabel}
                          </button>
                        </div>
                      ) : null}
                    </section>
                  ) : null}
                </>
              )}
            </section>,
            slot,
          )
        : slot && view
          ? createPortal(
              <section className="ds-records-view" aria-labelledby="records-view-title">
                <div className="ds-records-view__bar">
                  <h2 id="records-view-title" className="ds-records-view__count" aria-live="polite">
                    <strong>{view.n.toLocaleString('en-US')}</strong>{' '}
                    {view.n === 1 ? 'record' : 'records'} in view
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
                  <p className="ds-records-view__more">
                    No records here. Zoom out or move the map.
                  </p>
                ) : (
                  <RecordList ordered>
                    {view.shown.map((light) => (
                      <RecordRow
                        key={light.id}
                        row={rowFor(light)}
                        query={query}
                        photoUrl={hydratedPhotos[light.id]}
                      />
                    ))}
                  </RecordList>
                )}
              </section>,
              slot,
            )
          : null}
    </>
  );
}
