/**
 * PageFrame: the page frame every Reading, Record and Utility surface renders inside.
 *
 * Every page sits on one of the three shared containers from `@repo/ui` (read 680, record 964,
 * wide 1152; `.ds-wrap`). A page picks one with `width` and never sets a measure of its own:
 * per-route widths are how three surface classes ended up drawn at a dozen different widths.
 */

import React from 'react';
import type { ReactNode } from 'react';
import { cx } from '@repo/ui';
import { NightHold } from '../night/NightHold';
import { NightRest } from '../night/NightRest';
import type { Light } from '../../lib/night/lights';

void React;

export type PageWidth = 'read' | 'record' | 'wide';

export type PageFrameProps = {
  readonly children: ReactNode;
  readonly className?: string;
  /** Overrides the `<main>` element id. Skip-link target; defaults to the shell's `main`. */
  readonly id?: string;
  /**
   * The container. Trust and utility pages read at `read`, record pages at `record`, indexes,
   * charts and catalogs at `wide`. The default is `record` because the memorial wall (protected,
   * see docs/ui/PROTECTED-EXPERIENCES.md) renders a bare `<PageFrame>`.
   */
  readonly width?: PageWidth;
  /**
   * Optional right rail. It renders AFTER the column in the document so the rail's links never
   * come before the thing they group; the grid places it alongside on wide viewports and below
   * on narrow.
   */
  readonly rail?: ReactNode;
  /** Full-bleed block above the column: the record page's media masthead, the chapter's hero. */
  readonly masthead?: ReactNode;
  /** Full-bleed block below the column: the apparatus band (bibliography, provenance, gaps). */
  readonly foot?: ReactNode;
  /** The record this page is about, when it has a place: the map holds on it. */
  readonly light?: Light | null;
  /** The ground this page covers (west, south, east, north), when it has one. */
  readonly bounds?: readonly [number, number, number, number] | null;
  /** The page's own hand on the map, in place of the still hold (a chapter's `StoryTravel`). */
  readonly stage?: ReactNode;
};

export function PageFrame({
  children,
  className,
  id = 'main',
  width = 'record',
  rail,
  masthead,
  foot,
  light,
  bounds,
  stage,
}: PageFrameProps) {
  // Every page is on the night ground. The map is behind it only when the page is about a place
  // or a stretch of ground (`light`, `bounds`); a method page or a form is a document on ink.
  const mapped = light != null || bounds != null || stage !== undefined;
  return (
    <main
      className={cx('ds-night-main ds-night-doc ds-doc', className)}
      id={id}
      data-band={mapped ? 'short' : undefined}
      data-plain={mapped ? undefined : ''}
    >
      {stage ??
        (mapped ? <NightHold light={light ?? null} bounds={bounds ?? null} /> : <NightRest />)}
      {mapped ? (
        <div className="ds-night-doc__top">
          {masthead === undefined ? null : (
            <div className="ds-night-card ds-night-glass ds-night-lit">
              <div className="ds-night-card__in ds-doc__mast">{masthead}</div>
            </div>
          )}
        </div>
      ) : null}
      <div className="ds-night-doc__sheet">
        {mapped || masthead === undefined ? null : (
          <div className="ds-doc__mast ds-wrap">{masthead}</div>
        )}
        <div
          className={cx(
            'ds-doc__body',
            'ds-wrap',
            width !== 'wide' && `ds-wrap--${width}`,
            rail !== undefined && 'ds-doc__body--railed',
          )}
        >
          <div className="ds-doc__column">{children}</div>
          {rail === undefined ? null : <aside className="ds-doc__rail">{rail}</aside>}
        </div>
        {foot === undefined ? null : <div className="ds-doc__foot">{foot}</div>}
      </div>
    </main>
  );
}
