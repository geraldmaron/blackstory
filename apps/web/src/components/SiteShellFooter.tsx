/**
 * Document footer gate for the public shell.
 *
 * The Instrument is a full-viewport composition with the document scroll locked, so a mega
 * footer there has nowhere to live and would compete with the plate. Story's outro will supply
 * its own footer at the end of the document (SP-10); every other class gets this one.
 *
 * Reads the same surface class registry as the header and `shell.css`.
 */

'use client';

import { Suspense } from 'react';
import { usePathname } from 'next/navigation';
import { isFullWindowPath, isNightPath, surfaceClassFor } from '../lib/nav/surface-classes';
import { useSurfaceClass } from '../lib/nav/use-surface-class';
import { SiteFooter } from './SiteFooter';

export function SiteShellFooter() {
  return (
    <Suspense fallback={<SiteShellFooterFromPath />}>
      <SiteShellFooterFromSearch />
    </Suspense>
  );
}

function SiteShellFooterFromPath() {
  const pathname = usePathname() || '/';
  const surface = surfaceClassFor(pathname);
  if (surface === 'instrument' || surface === null || isFullWindowPath(pathname)) return null;
  return <SiteFooter night={isNightPath(pathname)} />;
}

function SiteShellFooterFromSearch() {
  const pathname = usePathname() || '/';
  const surface = useSurfaceClass();
  if (surface === 'instrument' || surface === null || isFullWindowPath(pathname)) return null;
  return <SiteFooter night={isNightPath(pathname)} />;
}
