/**
 * Mobile data layer (MOB-009; `docs/decisions-carryover.md`, "Mobile data boundary" for the
 * transport half and "Mobile cache and OTA release" for the cache half).
 *
 * Public surface: typed transport, SQLite cache, release-stamp invalidation,
 * bootstrap sync, artifact verification, offline signal, secure-store, and the
 * TanStack Query wiring. Feature code (MOB-012+) consumes THIS, not the internals.
 *
 * The native modules (expo-sqlite, expo-secure-store, NetInfo) are only reached
 * through the lazy factories below (`createRuntimeCache`), so importing this
 * barrel does not eagerly load a native module — tests import the specific pure
 * modules directly.
 */
import { openCache, type OpenCacheResult } from './open-cache';
import {
  createSqliteStore,
  createSqliteUserStateBacking,
  type UserStateBacking,
} from './db/sqlite-store';
import {
  openMobileDatabase,
  openMobileUserStateDatabase,
  deleteMobileDatabase,
  type SqliteDatabase,
} from './db/sqlite-database';

export {
  createTransport,
  createSupersedingRunner,
  TransportError,
  MAX_RESPONSE_BYTES,
  DEFAULT_RETRY_POLICY,
  parseRetryAfter,
} from './transport';
export type { Transport, ReadResult, ReadOptions, TransportRetryPolicy } from './transport';

export {
  createReleaseCache,
  ArtifactVerificationError,
  PayloadTooLargeError,
  hashSearchKey,
} from './release-cache';
export type { ReleaseCache, FreshnessSignal, CachedRead } from './release-cache';

export { isReleaseStampStale, isEntryServable } from './release';
export { createBootstrapSynchronizer, deriveEndpointStamp, BOOTSTRAP_PATH } from './bootstrap-sync';
export type { BootstrapSynchronizer, SyncResult } from './bootstrap-sync';

export {
  CACHE_BYTE_CEILING,
  CACHE_LOW_WATER,
  assertCacheSafe,
  isNeverCacheKey,
  NeverCacheViolation,
  evictIfOverCeiling,
} from './cache-policy';

export { clearCache, cacheDiagnostics } from './diagnostics';
export type { CacheDiagnostics } from './diagnostics';

export { openCache } from './open-cache';
export type { OpenCacheResult, CacheMode } from './open-cache';

export { runMigrations } from './db/migrations';
export type { MigrationOutcome } from './db/migrations';
export { CACHE_SCHEMA_VERSION, USER_STATE_TABLE } from './db/schema';
export { createMemoryStore } from './db/memory-store';
export { createSqliteStore, createSqliteUserStateBacking } from './db/sqlite-store';
export type { UserStateBacking } from './db/sqlite-store';
export {
  META_KEYS,
  RELEASE_COUPLED_NAMESPACES,
  USER_STATE_KEYS,
  LEGACY_META_USER_STATE_KEYS,
  readUserStateWithLegacyFallback,
  writeUserState,
  preserveLegacyUserState,
} from './db/store';
export type { CacheStore, StoredEntry, CacheNamespace, UserStateCapableStore } from './db/store';

export { createManualConnectivity, createNetInfoConnectivity } from './offline';
export type { Connectivity, ConnectivityState } from './offline';

export {
  createSecretStore,
  assertSmallSecret,
  SECRET_KEYS,
  MAX_SECRET_BYTES,
  SecretTooLargeError,
} from './secure-store';
export type { SecretStore, SecretKey, SecretBackend } from './secure-store';

export {
  createMobileQueryClient,
  createSqlitePersister,
  shouldPersistQuery,
  mobileDehydrateOptions,
} from './query-client';

export type {
  BootstrapResponseV1,
  EntityV1,
  ReleaseManifestView,
  ManifestArtifactHashRef,
} from './contracts';

/**
 * Opens the real on-disk cache with the full degradation ladder (open-cache.ts).
 * User state (`reader.saved_v1`, `reader.recent_v1`, theme, onboarding) lives in its own isolated
 * `blackstory-user.db` so disposable cache corruption/deletion never wipes saved bookmarks.
 */
export async function createRuntimeCache(): Promise<OpenCacheResult> {
  let userStateDb: SqliteDatabase | undefined;
  let userStateBacking: UserStateBacking | undefined;
  try {
    userStateDb = await openMobileUserStateDatabase();
    const backing = createSqliteUserStateBacking(userStateDb);
    await backing.ensureUserStateSchema();
    userStateBacking = backing;
  } catch {
    userStateDb = undefined;
    userStateBacking = undefined;
  }

  return openCache({
    openSqliteStore: async () => createSqliteStore(await openMobileDatabase(), userStateDb),
    deleteDatabaseFile: deleteMobileDatabase,
    userStateBacking,
  });
}
