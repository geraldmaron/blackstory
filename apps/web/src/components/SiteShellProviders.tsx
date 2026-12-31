'use client';

/**
 * Client map providers for the public shell.
 *
 * `MapMomentStage` and `MapStageProvider` mount synchronously (no `next/dynamic`, no
 * `ssr: false`) so the shell they wrap — header, search, footer — is present in the
 * server-rendered HTML on every route, including a reader with JavaScript disabled and a
 * crawler that never runs it. Both providers are pure over their render path: no browser
 * global is read outside a `useEffect`, and neither takes props this shell has to await (see
 * each component's own doc comment — `MapStageProvider` always mounts "bare", built from no
 * server data). There is nothing here for SSR to fail on.
 *
 * The actual MapLibre instance stays client-only by construction, not by this boundary:
 * `MapStage.tsx` dynamically `import()`s `maplibre-gl` itself, inside a mount effect, which is
 * the one and only place the library's runtime is ever loaded, and the only module allowed to
 * construct a map (`docs/decisions-carryover.md`, "Persistent map canvas": one instance).
 * Removing `ssr: false` here does not pull WebGL into the server bundle. It only lets the
 * surrounding markup (the plate's own inert `<div>`, the header, the footer) render up front.
 */

import { Suspense, useEffect, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { syncThemeColorMeta } from '@repo/ui';
import { MapMomentStage } from './map-stage/MapMoment';
import { MapStageProvider } from './map-stage/MapStage';
import { CollectionsProvider } from './collections/CollectionsProvider';
import { NightStage } from './night/NightStage';
import { OfflineNotice } from './OfflineNotice';
import { SiteShellFooter } from './SiteShellFooter';
import { SiteShellHeader } from './SiteShellHeader';
import { NavigationProgress } from './shell/NavigationProgress';
import { WorldControls } from './shell/WorldControls';

export type SiteShellProvidersProps = {
  readonly children: ReactNode;
};

export function SiteShellProviders({ children }: SiteShellProvidersProps) {
  // The browser chrome follows the site's theme, not the OS one the viewport tags are keyed on.
  useEffect(() => syncThemeColorMeta(), []);
  const pathname = usePathname() || '/';
  // Standalone design sandbox mounts zero public shell chrome, map stage, or night stage.
  if (pathname === '/_studio' || pathname.startsWith('/_studio/')) {
    return <>{children}</>;
  }
  // Only the live 3D globe routes mount NightStage; every other surface renders cleanly on its
  // own Obsidian / Archive Paper / Sacred Memorial register without night.css or dark-ground lock.
  const globeRoute =
    pathname === '/' ||
    pathname === '/near' ||
    pathname === '/archive' ||
    pathname === '/explore' ||
    pathname === '/records';
  return (
    <MapMomentStage>
      <MapStageProvider>
        <CollectionsProvider>
          <div className="ds-shell">
            <Suspense fallback={null}>
              <NavigationProgress />
            </Suspense>
            <SiteShellHeader />
            {/* Straight after the bar: the switches that stop motion mount only on live globe routes.
                Still reading, reference, and memorial surfaces have no motion to hold. */}
            {globeRoute ? <WorldControls /> : null}
            <OfflineNotice />
            <div className="ds-shell-body">
              {globeRoute ? <NightStage>{children}</NightStage> : children}
            </div>
            <SiteShellFooter />
          </div>
        </CollectionsProvider>
      </MapStageProvider>
    </MapMomentStage>
  );
}
