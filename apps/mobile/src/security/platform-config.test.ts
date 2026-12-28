import { readFileSync } from 'fs';
import { resolve } from 'path';

/**
 * Platform ergonomics and Universal Links config checks.
 *
 * Verifies Android keyboard layout, platform identifiers, iPad support in
 * `app.config.ts`, and v13 route parity + API exclusions in the local AASA fixture.
 */

type PlatformAppConfig = {
  ios?: {
    supportsTablet?: boolean;
    bundleIdentifier?: string;
    infoPlist?: {
      NSLocationWhenInUseUsageDescription?: string;
      NSMotionUsageDescription?: string;
    };
  };
  android?: {
    package?: string;
    allowBackup?: boolean;
    blockedPermissions?: string[];
    softwareKeyboardLayoutMode?: string;
    predictiveBackGestureEnabled?: boolean;
  };
  plugins?: unknown[];
};

type AppConfigModule = {
  default: PlatformAppConfig;
};

type AasaPayload = {
  applinks?: {
    apps?: unknown[];
    details?: {
      appID?: string;
      paths?: string[];
    }[];
  };
};

function configFor(variant: 'development' | 'preview' | 'production'): PlatformAppConfig {
  const saved = { APP_VARIANT: process.env.APP_VARIANT, API_BASE_URL: process.env.API_BASE_URL };
  let loaded: PlatformAppConfig = {};
  try {
    process.env.APP_VARIANT = variant;
    process.env.API_BASE_URL =
      variant === 'production' ? 'https://api.blackstory.app' : 'http://127.0.0.1:8080';
    jest.isolateModules(() => {
      /* eslint-disable-next-line @typescript-eslint/no-require-imports */
      loaded = (require('../../app.config') as AppConfigModule).default;
    });
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  return loaded;
}

describe('platform configuration (app.config.ts)', () => {
  it.each([
    ['development', 'app.blackstory.mobile.dev'],
    ['preview', 'app.blackstory.mobile.preview'],
    ['production', 'app.blackstory.mobile'],
  ] as const)(
    'sets Android keyboard resize, platform identifiers, and iPad support in %s',
    (variant, expectedId) => {
      const config = configFor(variant);
      expect(config.android?.softwareKeyboardLayoutMode).toBe('resize');
      expect(config.android?.package).toBe(expectedId);
      expect(config.android?.allowBackup).toBe(false);
      expect(config.android?.blockedPermissions).toEqual([
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
      ]);
      expect(config.plugins).toContain('./plugins/with-android-gradle-memory');
      expect(config.ios?.supportsTablet).toBe(true);
      expect(config.ios?.bundleIdentifier).toBe(expectedId);
      expect(config.ios?.infoPlist?.NSLocationWhenInUseUsageDescription?.trim()).toBeTruthy();
      expect(config.ios?.infoPlist?.NSMotionUsageDescription?.trim()).toBeTruthy();
    },
  );
});

describe('Apple App Site Association fixture', () => {
  const aasaPath = resolve(__dirname, '../../public/.well-known/apple-app-site-association');

  it('parses as valid JSON, keeps the production appID, covers v13 routes, and excludes API paths', () => {
    const raw = readFileSync(aasaPath, 'utf8');
    const parsed = JSON.parse(raw) as AasaPayload;
    const details = parsed.applinks?.details ?? [];
    const entry = details.find((item) => item.appID === '4Q2XU7D33G.app.blackstory.mobile');
    expect(entry).toBeDefined();

    const paths = entry?.paths ?? [];
    for (const requiredRoute of [
      '/archive',
      '/records',
      '/handbook',
      '/exhibits',
      '/data',
      '/law/*',
      '/books/*',
      '/memorial',
      '/presidents/*',
      '/entity/*',
      '/stories/*',
      '/corrections',
      '/corrections/submit',
    ]) {
      expect(paths).toContain(requiredRoute);
    }

    // Retired or web-only paths stay out of Universal Links so receipt status lookups
    // (`/corrections/status/*`) and pruned legacy routes stay on the web.
    for (const retiredRoute of [
      '/myths',
      '/myths/*',
      '/facts',
      '/facts/*',
      '/more',
      '/learn',
      '/corrections/*',
    ]) {
      expect(paths).not.toContain(retiredRoute);
    }

    for (const excludedApi of ['NOT /locate/api/*', 'NOT /submit/api/*']) {
      expect(paths).toContain(excludedApi);
    }

    // Apple evaluates AASA paths in order (first match wins); API exclusions must precede
    // any route or wildcard that shares the same prefix.
    expect(paths.indexOf('NOT /corrections/api/*')).toBeGreaterThanOrEqual(0);
    expect(paths.indexOf('NOT /corrections/api/*')).toBeLessThan(
      paths.indexOf('/corrections/submit'),
    );
    expect(paths.indexOf('NOT /history/api/*')).toBeGreaterThanOrEqual(0);
    expect(paths.indexOf('NOT /history/api/*')).toBeLessThan(paths.indexOf('/history/*'));
  });
});
