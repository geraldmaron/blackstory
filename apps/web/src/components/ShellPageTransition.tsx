/**
 * The page-root wrapper the App Router remounts on every navigation.
 *
 * It carries `data-surface`, the surface class of the route being rendered
 * (`docs/ui/archive/patterns-surface-classes.md`). This is the one place the class is emitted, and it
 * is emitted here rather than on each page's `<main>` so that a new route cannot ship without
 * one: `lib/nav/surface-classes.ts` owns the table and its coverage test walks the route tree.
 * The wrapper is server-rendered, so the attribute is in the first painted HTML and shell CSS
 * can read it before hydration.
 *
 * There is no CSS enter animation on this element: an opacity fade blanked the streamed loading UI,
 * and a transform made the wrapper the containing block for the fixed map plate, so the plate
 * scrolled with the document instead of holding the viewport. The page-to-page cross-fade is the
 * browser's View Transitions API instead, through React's `<ViewTransition>` around the content
 * (Next 16 needs no config flag). React names that element only while a navigation transition
 * runs, and the fade lives in `::view-transition-*` pseudo-elements on the document, so no class
 * here animates and no ancestor of the map gets a transform. The pseudo-element CSS, and the
 * switches that turn it off (reduced motion, "Hold still"), are in
 * `components/night/transitions.css`. Browsers without the API swap instantly.
 *
 * THERE IS NO SUSPENSE BOUNDARY HERE, and there must not be one that wraps `children`.
 * A page-root Suspense fallback would render `<FrameFromPath>{children}</FrameFromPath>`
 * around `<FrameFromSearch>{children}</FrameFromSearch>`, handing the entire page to both halves.
 * React would then stream duplicate landmarks, headings, and ids while the fallback remains
 * visually hidden at 0x0.
 *
 * `useSurfaceClass()` reads `usePathname()` and does not suspend. A component that genuinely uses
 * `useSearchParams()` must own a local boundary rather than wrapping this component's children.
 *
 * `<ReadingProgress>` is mounted here too, not inside any individual room:
 * this is the one place `surface` is already resolved for every route, so it is also the one
 * place the progress rule can be class-wide rather than something each Reading screen has to
 * remember to render. The component itself decides whether that renders anything; see its own
 * doc comment.
 */
'use client';

import { type ReactNode, ViewTransition } from 'react';
import type { SurfaceClass } from '../lib/nav/surface-classes';
import { useSurfaceClass } from '../lib/nav/use-surface-class';
import { ReadingProgress } from './page/ReadingProgress';

export type ShellPageTransitionProps = {
  readonly children: ReactNode;
};

export function ShellPageTransition({ children }: ShellPageTransitionProps) {
  return <ShellPageChrome surface={useSurfaceClass()}>{children}</ShellPageChrome>;
}

function ShellPageChrome({
  children,
  surface,
}: {
  readonly children: ReactNode;
  readonly surface: SurfaceClass | null;
}) {
  return (
    // Outermost on purpose: React only runs enter and exit for a ViewTransition with no DOM
    // node above it in what mounts.
    <ViewTransition enter="ds-page-in" exit="ds-page-out" default="none">
      <div className="ds-shell-page-transition" {...(surface ? { 'data-surface': surface } : {})}>
        <ReadingProgress surface={surface} />
        <div className="ds-shell-page-transition__content">{children}</div>
      </div>
    </ViewTransition>
  );
}
