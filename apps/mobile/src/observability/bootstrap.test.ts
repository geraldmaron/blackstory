import { createMemoryStore, createManualConnectivity, META_KEYS } from '../data';
import { initializeObservability, resolveReportContext, refreshReportContext } from './bootstrap';
import {
  getActiveReportContext,
  getObservabilityConfig,
  __resetObservabilityForTests,
} from './crash-reporter';

/**
 * Runtime wiring smoke tests use the existing in-memory cache and connectivity doubles. They
 * exercise assembly and nonthrowing behavior with jest-expo configuration, not native-device
 * integration.
 */

beforeEach(() => {
  __resetObservabilityForTests();
});

afterEach(() => {
  __resetObservabilityForTests();
});

describe('resolveReportContext', () => {
  it('assembles a report context from the cache diagnostics and connectivity state', async () => {
    const store = createMemoryStore();
    await store.ensureSchema();
    await store.setMeta(META_KEYS.releaseId, 'release-2026-07-19');
    const connectivity = createManualConnectivity('online');

    const context = await resolveReportContext(store, connectivity);

    expect(context.releaseId).toBe('release-2026-07-19');
    expect(context.degraded).toBe(false);
    expect(typeof context.schemaVersion).toBe('number');
    // platform is whatever the jest-expo test environment reports; must
    // never be empty/undefined — always a resolved or "unknown" string.
    expect(typeof context.platform).toBe('string');
    expect(context.platform.length).toBeGreaterThan(0);
  });

  it('marks the context degraded when connectivity reports offline', async () => {
    const store = createMemoryStore();
    await store.ensureSchema();
    const connectivity = createManualConnectivity('offline');

    const context = await resolveReportContext(store, connectivity);
    expect(context.degraded).toBe(true);
  });

  it('never throws even if the cache store diagnostics call rejects', async () => {
    const store = createMemoryStore();
    // Deliberately do NOT call ensureSchema — some memory-store operations
    // may still succeed on an empty map, but resolveReportContext itself
    // must not throw regardless.
    const connectivity = createManualConnectivity('unknown');
    await expect(resolveReportContext(store, connectivity)).resolves.toBeDefined();
  });

  it('prefers Constants.nativeBuildVersion over expoConfig build numbers and falls back when absent', async () => {
    const store = createMemoryStore();
    await store.ensureSchema();
    const connectivity = createManualConnectivity('online');

    async function loadAndResolve(mockConstants: Record<string, unknown>) {
      let isolatedResolve!: typeof resolveReportContext;
      jest.isolateModules(() => {
        jest.doMock('expo-constants', () => ({
          __esModule: true,
          default: mockConstants,
        }));
        /* eslint-disable-next-line @typescript-eslint/no-require-imports */
        isolatedResolve = (require('./bootstrap') as typeof import('./bootstrap'))
          .resolveReportContext;
      });
      return isolatedResolve(store, connectivity);
    }

    try {
      const withNative = await loadAndResolve({
        nativeBuildVersion: '47',
        expoConfig: {
          version: '1.0.1',
          ios: { buildNumber: '12' },
          android: { versionCode: 12 },
        },
      });
      expect(withNative.buildNumber).toBe('47');

      const fallbackIos = await loadAndResolve({
        nativeBuildVersion: null,
        expoConfig: {
          version: '1.0.1',
          ios: { buildNumber: '12' },
          android: { versionCode: 19 },
        },
      });
      expect(fallbackIos.buildNumber).toBe('12');

      const fallbackAndroid = await loadAndResolve({
        nativeBuildVersion: '   ',
        expoConfig: {
          version: '1.0.1',
          android: { versionCode: 19 },
        },
      });
      expect(fallbackAndroid.buildNumber).toBe('19');
    } finally {
      jest.dontMock('expo-constants');
    }
  });
});

describe('initializeObservability', () => {
  it('never throws and returns a result even with no native SDK present (default sandbox/CI state)', async () => {
    const store = createMemoryStore();
    await store.ensureSchema();
    const connectivity = createManualConnectivity('online');

    const result = await initializeObservability(store, connectivity);
    expect(result).toEqual({ initialized: true, observabilityEnabled: true });
    expect(getObservabilityConfig().observabilityEnabled).toBe(true);
    expect(getActiveReportContext().degraded).toBe(false);
  });
});

describe('refreshReportContext', () => {
  it('updates the active report context without throwing', async () => {
    const store = createMemoryStore();
    await store.ensureSchema();
    await store.setMeta(META_KEYS.releaseId, 'release-a');
    const connectivity = createManualConnectivity('online');

    await refreshReportContext(store, connectivity);
    expect(getActiveReportContext().releaseId).toBe('release-a');

    await store.setMeta(META_KEYS.releaseId, 'release-b');
    await refreshReportContext(store, connectivity);
    expect(getActiveReportContext().releaseId).toBe('release-b');
  });
});
