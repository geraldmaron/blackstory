/**
 * Clean-slate Monograph & Utility Frame (`PageFrame`).
 * Replaces the legacy `ds-night-doc` / `ds-night-glass` / `page-kit.css` wrapper with
 * our Obsidian Opener (`.bs-opener`) dissolving into Textured Archive Paper (`.bs-folio`).
 */
import React from 'react';
import type { ReactNode } from 'react';
import { cx } from '@repo/ui';
import type { Light } from '../../lib/night/lights';

void React;

export type PageWidth = 'read' | 'record' | 'wide';

export type PageFrameProps = {
  readonly children: ReactNode;
  readonly className?: string;
  readonly id?: string;
  readonly width?: PageWidth;
  readonly rail?: ReactNode;
  readonly masthead?: ReactNode;
  readonly foot?: ReactNode;
  readonly light?: Light | null;
  readonly bounds?: readonly [number, number, number, number] | null;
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
}: PageFrameProps) {
  const layoutClass =
    rail !== undefined
      ? 'bs-folio__layout'
      : width === 'wide'
        ? 'bs-folio__layout bs-folio__layout--wide'
        : 'bs-folio__layout bs-folio__layout--single';

  return (
    <main className={cx('bs-surface bs-surface--obsidian', className)} id={id}>
      {masthead !== undefined ? (
        <>
          <header className="bs-opener">{masthead}</header>
          <div className="bs-dissolve" aria-hidden="true" />
        </>
      ) : null}

      <div className="bs-folio">
        <div className="bs-folio__bar">
          <span className="bs-kicker bs-kicker--light" style={{ margin: 0 }}>
            BlackStory · On the record
          </span>
        </div>
        <div className={layoutClass}>
          <div className="bs-monograph-col">{children}</div>
          {rail !== undefined ? <aside className="bs-folio__rail">{rail}</aside> : null}
        </div>
        {foot !== undefined ? (
          <div className="bs-container" style={{ marginTop: 48 }}>
            {foot}
          </div>
        ) : null}
      </div>
    </main>
  );
}
