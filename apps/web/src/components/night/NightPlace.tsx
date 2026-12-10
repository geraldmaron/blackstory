'use client';

/**
 * A place field and a locate button for a document's caption: a typed place, or the reader's own
 * position, opens Nearby on it. The request rides in memory (night-readout.ts), never in the
 * address.
 */
import React from 'react';
import { useRouter } from 'next/navigation';
import { PlaceControl } from '../map-experience/PlaceControl';
import { askNear } from './night-readout';

void React;

export function NightPlace({
  onPlace,
}: {
  /** Given, a typed place is handed here (the full-screen map goes to it) and not to Nearby. */
  readonly onPlace?: (name: string, c: readonly [number, number]) => void;
} = {}) {
  const router = useRouter();
  return (
    <div className="ds-night-place">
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
          if (onPlace) return onPlace(resolved.target.label, [lng, lat]);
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
