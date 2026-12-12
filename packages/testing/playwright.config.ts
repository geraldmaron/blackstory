import { defineConfig } from '@playwright/test';
import { THEMES, VIEWPORTS } from './src/visual/routes.ts';

const PORT = Number(process.env.PORT ?? 3048);

/**
 * Visual baseline + rendered-page rules for the web app.
 *
 * Uses the installed Google Chrome (`channel: 'chrome'`) so no browser download is needed and the
 * WebGL map paints. Attaches to a server already listening on PORT (the developer's own, per
 * CLAUDE.md "Web local QA") and starts `pnpm run dev:web` only when nothing is there.
 *
 * Snapshot paths include {platform}, so a macOS baseline is never compared against Linux output.
 * The installed Chrome version is NOT pinned; a Chrome update can move pixels and needs a re-baseline. Data is the live published catalog; see visual.spec.ts for masking.
 */
export default defineConfig({
  testDir: './src/visual',
  testMatch: '**/*.spec.ts',
  snapshotPathTemplate: '{testDir}/__screenshots__/{platform}/{projectName}/{arg}{ext}',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  reporter: [['list']],
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.02, animations: 'disabled', caret: 'hide' },
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: 'chrome',
    reducedMotion: 'reduce',
    deviceScaleFactor: 1,
    launchOptions: { args: ['--use-angle=metal'] },
  },
  projects: Object.entries(VIEWPORTS).flatMap(([vp, viewport]) =>
    THEMES.map((theme) => ({
      name: `${vp}-${theme}`,
      metadata: { theme },
      // A phone and a tablet are touch devices: `(pointer: coarse)` rules, which carry the 44px
      // targets, only apply when the browser says so.
      use: { viewport, colorScheme: theme, hasTouch: vp !== 'desktop' },
    })),
  ),
  webServer: {
    command: 'pnpm run dev:web',
    cwd: '../..',
    url: `http://localhost:${PORT}/faq`,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
