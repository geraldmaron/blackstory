'use client';

/**
 * Where, as one compact control: a place field, a radius once a place is set, and how location
 * works behind a disclosure.
 *
 * Typing suggests matching records from the catalog already in hand; Enter resolves a city,
 * state, ZIP or address through `/locate/api` (the U.S. Census geocoder, server side, never a
 * browser map key). Locating the device is the map's own button. The field carries it at its
 * trailing edge only when the caller passes `onLocate`, which it does where that button is
 * covered (a phone sheet at full height), so one viewport never holds two locate controls.
 *
 * Location is opt-in: the browser prompt can only follow a press of a locate button, and nothing
 * runs on mount.
 */
import React, { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Segmented, cx } from '@repo/ui';
import {
  clearRequestIntegrityToken,
  getRequestIntegrityHeaders,
} from '../../lib/request-integrity/client';
import { fetchLocateByAddress } from '../../lib/geocode/locate-client';
import type { ExploreMapFeature } from '../../lib/map-experience/build-explore-map-source';
import {
  ARCHIVE_RADIUS_PRESETS,
  exploreRadiusPresetById,
  type ExploreRadiusPreset,
  type ExploreRadiusPresetId,
} from '../../lib/map-experience/explore-place-radius';
import {
  resolveExploreAddressCamera,
  type ExploreAddressCameraTarget,
} from '../../lib/map-experience/resolve-explore-address-camera';
import {
  suggestCatalogRecords,
  type CatalogRecordSuggestion,
} from '../../lib/map-experience/suggest-catalog-records';
import { exactPlace, type PlaceSuggestion } from '../../lib/night/place-suggest';
import { kindLabelForMark } from '../entity/record-mark';
import './place-control.css';

void React;

export type PlaceResolved =
  | { readonly kind: 'record'; readonly entityId: string }
  | { readonly kind: 'place'; readonly target: ExploreAddressCameraTarget }
  /** A state or a town the archive holds, chosen from the suggestions or typed outright. */
  | { readonly kind: 'area'; readonly place: PlaceSuggestion };

export type PlaceControlProps = {
  readonly catalogFeatures: readonly ExploreMapFeature[];
  readonly onResolved: (resolved: PlaceResolved) => void;
  /** The surface's shared locate action, when the map's own locate button is out of sight. */
  readonly onLocate?: () => void;
  readonly locating?: boolean;
  /** True while a place (typed or the device's) narrows the map: the radius shows then. */
  readonly placed: boolean;
  readonly radiusId: ExploreRadiusPresetId;
  readonly onRadiusChange: (id: ExploreRadiusPresetId) => void;
  /** Focus the field on mount (`?find=place`). */
  readonly autoFocus?: boolean;
  /** False where no records are passed: the field then does not offer to find one. */
  readonly offersRecords?: boolean;
  readonly className?: string;
  /** States and towns to offer while typing (`place-suggest.ts`); without it, none are. */
  readonly suggestPlace?: (typed: string) => readonly PlaceSuggestion[];
  /** Custom in-memory record suggestions (used by `/archive` over the NightStage feed). */
  readonly suggestRecords?: ((typed: string) => readonly CatalogRecordSuggestion[]) | undefined;
  /** Radius chips to show when `placed` is true (defaults to 1 mi, 5 mi, 25 mi, 50 mi, Any). */
  readonly radiusPresets?: readonly ExploreRadiusPreset[];
  /** External alert text (such as a geolocation error), always rendered with `role="alert"`. */
  readonly alertMessage?: string | null;
  /** External polite status text (such as "Finding your location..."). */
  readonly statusMessage?: string | null;
  /** Omit the privacy disclosure in compact map overlay bars where vertical room is tight. */
  readonly compact?: boolean;
};

type Status =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'error'; readonly message: string };

const ERRORS = {
  fallback: 'No place matched. Try a city and state, or a ZIP.',
  rate_limited: 'Too many lookups. Wait a moment and try again.',
  request_integrity_denied: 'This browser session could not be verified. Reload and try again.',
  invalid_query: 'That could not be read as an address, city or ZIP.',
  network_error: 'Place lookup is unreachable right now. Try again shortly.',
  no_camera: 'That place resolved, but the map could not frame it.',
} as const;

export function PlaceControl({
  catalogFeatures,
  onResolved,
  onLocate,
  locating = false,
  placed,
  radiusId,
  onRadiusChange,
  autoFocus = false,
  offersRecords = true,
  className,
  suggestPlace,
  suggestRecords,
  radiusPresets = ARCHIVE_RADIUS_PRESETS,
  alertMessage = null,
  statusMessage = null,
  compact = false,
}: PlaceControlProps) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [listOpen, setListOpen] = useState(false);
  /** The option the arrow keys are on: 0 is the place lookup, then the records. -1 is none. */
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const fieldId = useId();
  const listId = useId();
  const statusId = useId();

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  const deferred = useDeferredValue(query);
  const suggestions = useMemo(() => {
    if (deferred.trim().length < 2) return [];
    if (suggestRecords) return suggestRecords(deferred);
    return suggestCatalogRecords(deferred, catalogFeatures, 5);
  }, [deferred, catalogFeatures, suggestRecords]);
  const areas = useMemo(
    () => (suggestPlace ? suggestPlace(deferred) : []),
    [deferred, suggestPlace],
  );
  // Two groups, so both kinds of search are visible: a place moves the map, a record opens it.
  const typed = deferred.trim();
  const showList = listOpen && typed.length >= 2;
  // Options in order: the places the archive holds, the address lookup, then records.
  const lookUpAt = areas.length;
  const optionCount = showList ? areas.length + 1 + suggestions.length : 0;
  const optionId = (index: number) => `${listId}-option-${index}`;
  useEffect(() => setActive(-1), [typed, showList]);

  function chooseActive() {
    if (active < lookUpAt) pickArea(areas[active]!);
    else if (active === lookUpAt) void lookUp(typed);
    else if (suggestions[active - lookUpAt - 1]) pickRecord(suggestions[active - lookUpAt - 1]!);
  }

  function pickArea(place: PlaceSuggestion) {
    setListOpen(false);
    setQuery(place.name);
    setStatus({ kind: 'idle' });
    onResolved({ kind: 'area', place });
  }

  function pickRecord(record: CatalogRecordSuggestion) {
    setListOpen(false);
    setQuery(record.displayName);
    setStatus({ kind: 'idle' });
    onResolved({ kind: 'record', entityId: record.entityId });
  }

  async function lookUp(raw: string) {
    const text = raw.trim();
    if (!text) return;
    setListOpen(false);
    // A state or town the archive holds, named outright: no geocoder round trip either.
    const named = suggestPlace ? exactPlace(text, suggestPlace(text)) : undefined;
    if (named) {
      pickArea(named);
      return;
    }
    // A record named exactly is grounded in published coordinates: no geocoder round trip.
    const exact = (
      suggestRecords ? suggestRecords(text) : suggestCatalogRecords(text, catalogFeatures, 1)
    )[0];
    if (exact && exact.displayName.toLowerCase() === text.toLowerCase()) {
      pickRecord(exact);
      return;
    }
    setStatus({ kind: 'loading' });
    const lookUpOnce = async () =>
      fetchLocateByAddress(text, await getRequestIntegrityHeaders(), { forCamera: true });
    let result = await lookUpOnce();
    // This tab's cached token can outlive the shared cookie: ask for the current one, once.
    if (result.kind === 'request_integrity_denied') {
      clearRequestIntegrityToken();
      result = await lookUpOnce();
    }
    if (result.kind === 'resolved') {
      const target = resolveExploreAddressCamera(result.resolution);
      if (!target) {
        setStatus({ kind: 'error', message: ERRORS.no_camera });
        return;
      }
      setStatus({ kind: 'idle' });
      onResolved({ kind: 'place', target });
      return;
    }
    if (result.kind === 'fallback') {
      setStatus({ kind: 'error', message: result.fallback.message || ERRORS.fallback });
      return;
    }
    setStatus({
      kind: 'error',
      message:
        result.kind === 'rate_limited' ||
        result.kind === 'request_integrity_denied' ||
        result.kind === 'invalid_query'
          ? ERRORS[result.kind]
          : ERRORS.network_error,
    });
  }

  const loading = status.kind === 'loading';
  const resolvedAlert = status.kind === 'error' ? status.message : alertMessage;
  const resolvedStatus = loading ? 'Looking up that place...' : (statusMessage ?? '');

  return (
    <div className={cx('ds-place', compact && 'ds-place--compact', className)}>
      <form
        className="ds-place__field"
        role="search"
        aria-label="Find a place on the map"
        onSubmit={(event) => {
          event.preventDefault();
          void lookUp(query);
        }}
      >
        <svg className="ds-place__icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 14.5s4.75-4.4 4.75-8.1a4.75 4.75 0 1 0-9.5 0c0 3.7 4.75 8.1 4.75 8.1Z"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="8" cy="6.4" r="1.6" stroke="currentColor" strokeWidth="1.4" />
        </svg>
        <label className="ds-visually-hidden" htmlFor={fieldId}>
          {offersRecords ? 'Place, ZIP or record name' : 'Place or ZIP'}
        </label>
        <input
          ref={inputRef}
          id={fieldId}
          className="ds-place__input"
          type="search"
          role="combobox"
          name="place"
          autoComplete="off"
          enterKeyHint="search"
          placeholder={offersRecords ? 'City, state, ZIP or record' : 'City, state or ZIP'}
          value={query}
          aria-describedby={statusId}
          aria-controls={showList ? listId : undefined}
          aria-expanded={showList}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          aria-busy={loading || undefined}
          onFocus={() => setListOpen(true)}
          // Suggestions belong to the moment of typing: leaving the field closes them.
          onBlur={() => setListOpen(false)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && listOpen) {
              event.preventDefault();
              event.stopPropagation();
              setListOpen(false);
              return;
            }
            // Focus stays in the field; the arrows move a highlight the field points at.
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              if (typed.length < 2) return;
              event.preventDefault();
              if (!showList) {
                setListOpen(true);
                return;
              }
              const step = event.key === 'ArrowDown' ? 1 : -1;
              setActive((current) =>
                current < 0
                  ? step > 0
                    ? 0
                    : optionCount - 1
                  : (current + step + optionCount) % optionCount,
              );
              return;
            }
            if (event.key === 'Enter' && showList && active >= 0) {
              event.preventDefault();
              chooseActive();
            }
          }}
          onChange={(event) => {
            setListOpen(true);
            setQuery(event.currentTarget.value);
            if (status.kind === 'error') setStatus({ kind: 'idle' });
          }}
        />
        {onLocate ? (
          <button
            type="button"
            className="ds-place__locate"
            onClick={onLocate}
            disabled={locating}
            aria-busy={locating || undefined}
            aria-label={locating ? 'Finding your location' : 'Use my location'}
            title="Use my location"
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="4" stroke="currentColor" strokeWidth="1.6" />
              <path
                d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        ) : null}
      </form>

      {showList ? (
        <div
          className="ds-place__list"
          id={listId}
          role="listbox"
          aria-label="Places and records"
          // A press on an option must not blur the field, or the list closes before the click.
          onMouseDown={(event) => event.preventDefault()}
        >
          <ul className="ds-place__group" role="group" aria-labelledby={`${listId}-places`}>
            <li className="ds-place__group-label" id={`${listId}-places`} role="presentation">
              Places
            </li>
            {areas.map((place, index) => (
              <li
                key={`${place.kind}:${place.name}`}
                role="option"
                id={optionId(index)}
                aria-selected={active === index}
              >
                <button
                  type="button"
                  tabIndex={-1}
                  className="ds-place__option"
                  data-active={active === index || undefined}
                  onClick={() => pickArea(place)}
                >
                  <span className="ds-place__option-name">{place.name}</span>
                  <span className="ds-place__option-kind">
                    {place.kind === 'state'
                      ? 'State'
                      : `${place.n.toLocaleString('en-US')} ${place.n === 1 ? 'record' : 'records'}`}
                  </span>
                </button>
              </li>
            ))}
            <li role="option" id={optionId(lookUpAt)} aria-selected={active === lookUpAt}>
              <button
                type="button"
                tabIndex={-1}
                className="ds-place__option"
                data-active={active === lookUpAt || undefined}
                onClick={() => void lookUp(typed)}
              >
                <span className="ds-place__option-name">
                  {areas.length > 0
                    ? `Look up “${typed}” as an address`
                    : `Find “${typed}” on the map`}
                </span>
                <span className="ds-place__option-kind">Address</span>
              </button>
            </li>
          </ul>
          {suggestions.length > 0 ? (
            <ul className="ds-place__group" role="group" aria-labelledby={`${listId}-records`}>
              <li className="ds-place__group-label" id={`${listId}-records`} role="presentation">
                Records
              </li>
              {suggestions.map((record, index) => (
                <li
                  key={record.entityId}
                  role="option"
                  id={optionId(lookUpAt + index + 1)}
                  aria-selected={active === lookUpAt + index + 1}
                >
                  <button
                    type="button"
                    tabIndex={-1}
                    className="ds-place__option"
                    data-active={active === lookUpAt + index + 1 || undefined}
                    onClick={() => pickRecord(record)}
                  >
                    <span className="ds-place__option-name">{record.displayName}</span>
                    <span className="ds-place__option-kind">
                      {kindLabelForMark(record.kind) ?? record.kind}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <p className="ds-place__status" id={statusId} role="status" aria-live="polite">
        {resolvedStatus}
      </p>

      {resolvedAlert ? (
        <p className="ds-place__alert" role="alert">
          {resolvedAlert}
        </p>
      ) : null}

      {placed ? (
        <Segmented
          className="ds-place__radius"
          label="Distance from the place"
          name="explore-radius"
          value={radiusId}
          options={radiusPresets.map((preset) => ({
            value: preset.id,
            label: preset.id === 'all' ? 'Any' : preset.label,
          }))}
          onChange={(value) => onRadiusChange(exploreRadiusPresetById(value).id)}
        />
      ) : null}

      {compact ? null : (
        <details className="ds-place__privacy">
          <summary>How location works</summary>
          <p>
            Your device location is asked for only when you press a locate button, and it stays in
            this browser. A typed place goes to the U.S. Census geocoder to find its state, county
            and city, then is discarded.
          </p>
        </details>
      )}
    </div>
  );
}
