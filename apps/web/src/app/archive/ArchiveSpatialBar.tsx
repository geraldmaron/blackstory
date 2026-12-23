'use client';

/**
 * Persistent spatial discovery bar for `/archive` (both List and Map views) and `/near`.
 *
 * Keeps an editable place/record input, a 1-tap GPS locate button ("Use my location"), and live
 * segmented radius chips (`1 mi`, `5 mi`, `25 mi`, `50 mi`, `Any`) mounted at all times so a
 * reader can refine location or radius without wiping results or leaving the Archive.
 */
import React, { useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { PlaceControl, type PlaceResolved } from '../../components/map-experience/PlaceControl';
import { useNightStage } from '../../components/night/NightStage';
import { ARCHIVE_RADIUS_PRESETS } from '../../lib/map-experience/explore-place-radius';
import type { NearCity } from '../../lib/night/lights';
import { placeIndex, suggestPlaces } from '../../lib/night/place-suggest';
import { suggestLightRecords } from '../../lib/night/spatial-archive';
import {
  clearSpatialAnchor,
  setSpatialAnchor,
  setSpatialRadius,
  triggerSpatialLocate,
  useArchiveSpatialState,
} from './archive-spatial-state';

void React;

export type ArchiveSpatialBarProps = {
  /** Compact floating variant rendered over the map when the Archive drawer is collapsed. */
  readonly variant?: 'drawer' | 'map';
  /** Auto-focus the place input on arrival (e.g., `/near` or `#map-find`). */
  readonly autoFocus?: boolean;
  /** Quick-start cities shown before an anchor is chosen on `/near`. */
  readonly cities?: readonly NearCity[] | undefined;
};

export function ArchiveSpatialBar({
  variant = 'drawer',
  autoFocus = false,
  cities = [],
}: ArchiveSpatialBarProps) {
  const router = useRouter();
  const { engine, lights } = useNightStage();
  const { anchor, radiusId, locating, error, statusMessage } = useArchiveSpatialState();

  const places = useMemo(() => (lights ? placeIndex(lights) : []), [lights]);
  const suggestPlace = useCallback((typed: string) => suggestPlaces(typed, places), [places]);
  const suggestRecords = useCallback(
    (typed: string) => (lights ? suggestLightRecords(typed, lights, 5) : []),
    [lights],
  );

  const onResolved = useCallback(
    (resolved: PlaceResolved) => {
      if (resolved.kind === 'record') {
        const picked = lights?.find((light) => light.id === resolved.entityId);
        if (!picked) return;
        if (engine && engine.onPick) {
          engine.onPick(picked);
        } else {
          router.push(picked.href);
        }
        return;
      }

      if (resolved.kind === 'area') {
        const { place } = resolved;
        // Picking a state filters the Archive cleanly by state instead of averaging its bbox.
        if (place.kind === 'state') {
          clearSpatialAnchor();
          router.push(`/archive?state=${encodeURIComponent(place.code)}`, { scroll: false });
          return;
        }
        setSpatialAnchor({
          center: place.c,
          label: place.name,
          source: 'town',
          townName: place.name,
          note: 'Nearest sited records first.',
        });
        return;
      }

      const { lat, lng } = resolved.target.viewport;
      setSpatialAnchor({
        center: [lng, lat],
        label: resolved.target.label,
        source: 'place',
        note: 'Nearest sited records first.',
      });
    },
    [engine, lights, router],
  );

  const compact = variant === 'map';

  return (
    <div
      className={compact ? 'ds-spatial-bar ds-spatial-bar--map' : 'ds-spatial-bar ds-night-place'}
      data-spatial-active={anchor ? 'true' : undefined}
    >
      <PlaceControl
        catalogFeatures={[]}
        autoFocus={autoFocus}
        offersRecords
        placed={anchor !== null}
        radiusId={radiusId}
        radiusPresets={ARCHIVE_RADIUS_PRESETS}
        onRadiusChange={setSpatialRadius}
        onLocate={() => void triggerSpatialLocate()}
        locating={locating}
        suggestPlace={suggestPlace}
        suggestRecords={suggestRecords}
        alertMessage={error}
        statusMessage={statusMessage}
        compact={compact}
        onResolved={onResolved}
      />

      {!compact && !anchor && cities.length > 0 ? (
        <div className="ds-spatial-bar__cities" aria-label="Start with a city">
          <span className="ds-spatial-bar__cities-label">Start with a city</span>
          <div className="ds-spatial-bar__cities-list">
            {cities.map((city) => (
              <button
                key={city.name}
                type="button"
                className="ds-spatial-bar__city"
                onClick={() =>
                  setSpatialAnchor({
                    center: city.c,
                    label: city.name,
                    source: 'town',
                    townName: city.name,
                    note: `${city.count} records here have a known site.`,
                  })
                }
              >
                {city.name.split(',')[0]}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
