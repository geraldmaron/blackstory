'use client';

/**
 * A place field and a locate button for a document's caption: a typed place, or the reader's own
 * position, activates spatial discovery in place on `/archive` or opens Nearby from other pages.
 * The request rides in memory (`night-readout.ts`), never in the address.
 */
import React, { useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  clearSpatialAnchor,
  setSpatialAnchor,
  setSpatialRadius,
  triggerSpatialLocate,
  useArchiveSpatialState,
} from '../../app/archive/archive-spatial-state';
import { ARCHIVE_RADIUS_PRESETS } from '../../lib/map-experience/explore-place-radius';
import { placeIndex, suggestPlaces } from '../../lib/night/place-suggest';
import { suggestLightRecords } from '../../lib/night/spatial-archive';
import { PlaceControl } from '../map-experience/PlaceControl';
import { useNightStage } from './NightStage';
import { askNear } from './night-readout';

/** Said by the place field when it moves this page's map, so a list can follow (ArchiveStage). */
export const PLACE_EVENT = 'ds-night-place';

void React;

export function NightPlace({
  onPlace,
  stay = false,
  autoFocus = false,
}: {
  /** True when the reader came to type a place (`/locate`): the field takes focus. */
  readonly autoFocus?: boolean;
  /** Given, a typed place is handed here (the full-screen map goes to it) and not to Nearby. */
  readonly onPlace?: (name: string, c: readonly [number, number]) => void;
  /** True on the Archive: stays in place on `/archive` instead of navigating away. */
  readonly stay?: boolean;
} = {}) {
  const router = useRouter();
  const { engine, lights } = useNightStage();
  const spatial = useArchiveSpatialState();
  const index = useMemo(() => (lights ? placeIndex(lights) : []), [lights]);
  const suggestPlace = useCallback((typed: string) => suggestPlaces(typed, index), [index]);
  const suggestRecords = useCallback(
    (typed: string) => (lights ? suggestLightRecords(typed, lights, 5) : []),
    [lights],
  );
  const go = (name: string, c: readonly [number, number], zoom: number, town = false) => {
    if (onPlace) return onPlace(name, c);
    if (stay) {
      setSpatialAnchor({
        center: c,
        label: name,
        source: town ? 'town' : 'place',
        ...(town ? { townName: name } : {}),
        note: 'Nearest sited records first.',
      });
      if (engine) {
        engine.map.flyTo({ center: [c[0], c[1]], zoom, duration: engine.still ? 0 : 2200 });
      }
      return;
    }
    askNear({ kind: 'place', name, c, note: 'Nearest to the place you typed first.' });
    router.push('/near');
  };
  return (
    <div className="ds-night-place">
      <PlaceControl
        catalogFeatures={[]}
        autoFocus={autoFocus}
        offersRecords={stay}
        placed={stay && spatial.anchor !== null}
        radiusId={stay ? spatial.radiusId : 'all'}
        radiusPresets={ARCHIVE_RADIUS_PRESETS}
        onRadiusChange={stay ? setSpatialRadius : () => undefined}
        locating={stay ? spatial.locating : false}
        alertMessage={stay ? spatial.error : null}
        statusMessage={stay ? spatial.statusMessage : null}
        onLocate={() => {
          if (stay) {
            void triggerSpatialLocate();
            return;
          }
          askNear({ kind: 'locate' });
          router.push('/near');
        }}
        suggestPlace={suggestPlace}
        suggestRecords={stay ? suggestRecords : undefined}
        onResolved={(resolved) => {
          if (resolved.kind === 'record') {
            const picked = lights?.find((light) => light.id === resolved.entityId);
            if (!picked) return;
            if (engine?.onPick) engine.onPick(picked);
            else router.push(picked.href);
            return;
          }
          if (resolved.kind === 'area') {
            const { place } = resolved;
            // A state is the Archive's own filter: its list, its lights and its frame.
            if (place.kind === 'state') {
              clearSpatialAnchor();
              return router.push(`/archive?state=${encodeURIComponent(place.code)}`);
            }
            return go(place.name, place.c, 11.5, true);
          }
          if (resolved.kind !== 'place') return;
          const { lat, lng } = resolved.target.viewport;
          go(resolved.target.label, [lng, lat], 10.5);
        }}
      />
    </div>
  );
}
