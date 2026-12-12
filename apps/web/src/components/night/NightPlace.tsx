'use client';

/**
 * A place field and a locate button for a document's caption: a typed place, or the reader's own
 * position, opens Nearby on it. The request rides in memory (night-readout.ts), never in the
 * address.
 */
import React, { useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { placeIndex, suggestPlaces } from '../../lib/night/place-suggest';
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
  /** True on the Archive: a town or an address moves this page's map instead of opening Nearby. */
  readonly stay?: boolean;
} = {}) {
  const router = useRouter();
  const { engine, lights } = useNightStage();
  const index = useMemo(() => (lights ? placeIndex(lights) : []), [lights]);
  const suggestPlace = useCallback((typed: string) => suggestPlaces(typed, index), [index]);
  const go = (name: string, c: readonly [number, number], zoom: number, town = false) => {
    if (onPlace) return onPlace(name, c);
    if (stay && engine) {
      // A town's list is the records placed to it, the same ones its suggestion counted.
      window.dispatchEvent(new CustomEvent(PLACE_EVENT, { detail: town ? name : '' }));
      engine.map.flyTo({ center: [c[0], c[1]], zoom, duration: engine.still ? 0 : 2200 });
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
        offersRecords={false}
        placed={false}
        radiusId="all"
        onRadiusChange={() => undefined}
        onLocate={() => {
          askNear({ kind: 'locate' });
          router.push('/near');
        }}
        suggestPlace={suggestPlace}
        onResolved={(resolved) => {
          if (resolved.kind === 'area') {
            const { place } = resolved;
            // A state is the Archive's own filter: its list, its lights and its frame.
            if (place.kind === 'state') return router.push(`/archive?state=${place.code}`);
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
