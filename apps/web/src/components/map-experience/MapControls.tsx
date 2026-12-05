'use client';

/**
 * The map's own controls: move, zoom, locate, and north. Every maps app puts these on the map itself,
 * so that is where readers look for them.
 *
 * One column of equal-width buttons in the corner, grouped the way the familiar maps group theirs:
 * zoom in the corner (Google Maps), the compass joined on top of zoom while the map is turned
 * (Mapbox's navigation group), and the view tools above as one group (move, fit the list, near
 * me). The column is anchored at the bottom, so zoom never moves.
 *
 * No permanent move pad: no familiar map shows one, and a three-wide pad cannot sit in a one-wide
 * column. Dragging is still never the only way to pan (WCAG 2.5.7): the Move button opens the
 * arrows as a flyout to the column's left, laid out as the arrow keys are, its bottom row level
 * with the button. Escape or Move again closes it. Buttons are 40px with a mouse (Google's size)
 * and 44px on touch (map-controls.css). Grouping nearby records is not a control: it is always on.
 */
import React, { useId, useRef, useState } from 'react';
import { cx } from '@repo/ui';
import './map-controls.css';

void React;

export type PanDirection = 'north' | 'west' | 'south' | 'east';

/** Unit screen offsets for `map.panBy`: up the screen is north while the map is not turned. */
export const PAN_OFFSETS: Readonly<Record<PanDirection, readonly [number, number]>> = {
  north: [0, -1],
  west: [-1, 0],
  south: [0, 1],
  east: [1, 0],
};

/** What a move button says while the map is turned: its arrow follows the screen, not the compass. */
const SCREEN_WORD: Readonly<Record<PanDirection, string>> = {
  north: 'up',
  west: 'left',
  south: 'down',
  east: 'right',
};

const PAN_ARROW: Readonly<Record<PanDirection, string>> = {
  north: 'M5 12l5-5 5 5',
  west: 'M12 5l-5 5 5 5',
  south: 'M5 8l5 5 5-5',
  east: 'M8 5l5 5-5 5',
};

/**
 * The zoom pair, one sheet. The record embed (`RecordMap`) carries the same pair, so the two maps
 * cannot grow different buttons.
 */
export function ZoomStack({ onZoom }: { readonly onZoom: (delta: 1 | -1) => void }) {
  return (
    <div className="ds-map-controls__stack">
      <button
        type="button"
        className="ds-map-controls__btn"
        onClick={() => onZoom(1)}
        aria-label="Zoom in"
      >
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M10 4v12M4 10h12"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <button
        type="button"
        className="ds-map-controls__btn"
        onClick={() => onZoom(-1)}
        aria-label="Zoom out"
      >
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M4 10h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

export type MapControlsProps = {
  /** Move the view one step; the caller drives the camera, as it does for zoom. */
  readonly onPan: (direction: PanDirection) => void;
  /** Zoom by a whole step; the caller drives the camera. */
  readonly onZoom: (delta: 1 | -1) => void;
  /** Omit on a map with no "near me" (the list's map), and no locate button is drawn. */
  readonly onLocate?: () => void;
  readonly locating?: boolean;
  /** True while the reader's own position is the active "near" constraint. */
  readonly located?: boolean;
  /** Frame every record again: the list's map, whose camera the reader can now leave. */
  readonly onFit?: () => void;
  readonly bearing: number;
  readonly onResetBearing: () => void;
  /** True while the catalog loads: the controls are drawn but cannot be used. */
  readonly inert?: boolean;
  readonly className?: string;
};

/** The compass shows only when the plate is turned more than this many degrees off north. */
export const COMPASS_THRESHOLD_DEGREES = 1;

export function MapControls({
  onPan,
  onZoom,
  onLocate,
  locating = false,
  located = false,
  onFit,
  bearing,
  onResetBearing,
  inert = false,
  className,
}: MapControlsProps) {
  const [moving, setMoving] = useState(false);
  const padId = useId();
  const moveRef = useRef<HTMLButtonElement>(null);
  const rotated =
    Math.abs(((bearing % 360) + 360) % 360) > COMPASS_THRESHOLD_DEGREES &&
    Math.abs(((bearing % 360) + 360) % 360) < 360 - COMPASS_THRESHOLD_DEGREES;

  return (
    <div
      className={cx('ds-map-controls', className)}
      data-ground="ink"
      role="group"
      aria-label="Map controls"
      inert={inert}
    >
      {/* The view tools, one group: move, the whole list, the reader's own place. */}
      <div className="ds-map-controls__stack ds-map-controls__tools">
        <button
          ref={moveRef}
          type="button"
          className="ds-map-controls__btn"
          onClick={() => setMoving((open) => !open)}
          aria-label="Move the map with buttons"
          aria-expanded={moving}
          aria-controls={padId}
          title="Move"
        >
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M10 2.5v15M2.5 10h15M7.5 5 10 2.5 12.5 5M7.5 15l2.5 2.5 2.5-2.5M5 7.5 2.5 10 5 12.5M15 7.5l2.5 2.5-2.5 2.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        {onLocate ? (
          <button
            type="button"
            className="ds-map-controls__btn ds-map-controls__locate"
            onClick={onLocate}
            aria-label={located ? 'Re-center on your location' : 'Show records near your location'}
            aria-pressed={located}
            aria-busy={locating}
            data-state={locating ? 'locating' : located ? 'located' : 'idle'}
            title={located ? 'Re-center on you' : 'Near me'}
          >
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle
                cx="10"
                cy="10"
                r="4"
                stroke="currentColor"
                strokeWidth="1.5"
                fill={located ? 'currentColor' : 'none'}
              />
              <path
                d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        ) : null}
        {onFit ? (
          <button
            type="button"
            className="ds-map-controls__btn"
            onClick={onFit}
            aria-label="Show every record in the list"
            title="Fit the list"
          >
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        ) : null}
      </div>
      {moving ? (
        <div
          id={padId}
          className="ds-map-controls__pad"
          role="group"
          aria-label="Move the map"
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return;
            setMoving(false);
            moveRef.current?.focus();
          }}
        >
          {(Object.keys(PAN_OFFSETS) as PanDirection[]).map((direction) => (
            <button
              key={direction}
              type="button"
              className="ds-map-controls__btn"
              data-pan={direction}
              onClick={() => onPan(direction)}
              aria-label={`Move the map ${rotated ? SCREEN_WORD[direction] : direction}`}
            >
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d={PAN_ARROW[direction]}
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          ))}
        </div>
      ) : null}
      {rotated ? (
        <button
          type="button"
          className="ds-map-controls__btn ds-map-controls__compass"
          onClick={onResetBearing}
          aria-label="Reset map to north"
          title="Reset to north"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 20 20"
            aria-hidden="true"
            style={{ transform: `rotate(${-bearing}deg)` }}
          >
            <path d="M10 2.5 13 10h-6z" fill="var(--ds-accent-graphic)" />
            <path d="M10 17.5 7 10h6z" fill="currentColor" opacity="0.45" />
          </svg>
        </button>
      ) : null}
      {/* Zoom sits in the corner, where every maps app puts it. */}
      <ZoomStack onZoom={onZoom} />
    </div>
  );
}
