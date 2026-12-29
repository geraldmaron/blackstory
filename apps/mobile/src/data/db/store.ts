/**
 * Cache store port (MOB-009 §3).
 *
 * The persistence contract the cache policy, migrations, LRU eviction, release
 * invalidation and TanStack-Query persister are all written against. Two
 * implementations back it:
 *
 *   - `sqlite-store.ts` — the real expo-sqlite implementation (the engine
 *     chosen in `docs/decisions-carryover.md`, "Mobile stack").
 *   - `memory-store.ts` — an in-memory implementation used by the unit tests
 *     AND as the degraded, memory-only fallback when the on-disk DB cannot be
 *     opened (corrupt/locked) — the app still works online, just without
 *     cross-launch offline read (`docs/decisions-carryover.md`, "Mobile cache and OTA
 *     release": disabling the persistent cache degrades to online-only fetching).
 *
 * Modeling the port at THIS level (rows + meta, not raw SQL) is deliberate:
 * all the safety-critical policy logic (drop-and-rebuild migration, LRU, stamp
 * invalidation, never-cache enforcement) becomes testable in the node test
 * runner without a native SQLite engine. The raw-SQL translation lives in one
 * thin adapter whose device-level behavior is covered by an integration test
 * deferred to MOB-019 (see sqlite-store.ts header).
 */

/** Logical partitions of the cache. Each is release-coupled EXCEPT `meta`. */
export type CacheNamespace = 'entity' | 'search' | 'map' | 'artifact' | 'story';

export const RELEASE_COUPLED_NAMESPACES: readonly CacheNamespace[] = [
  'entity',
  'search',
  'map',
  'artifact',
  'story',
];

/** One persisted cache row. `value` is opaque already-safe JSON text — the
 * store never interprets it and the never-cache enforcement (cache-policy.ts)
 * guarantees no excluded field ever reaches this shape. */
export interface StoredEntry {
  readonly namespace: CacheNamespace;
  readonly key: string;
  /** Serialized payload (JSON text). Its byte length is counted for the ceiling. */
  readonly value: string;
  /** Release stamp under which this row was fetched (the single global stamp —
   * `docs/decisions-carryover.md`, "Mobile cache and OTA release"). */
  readonly releaseStamp: string;
  /** Strong ETag last seen, for conditional revalidation. */
  readonly etag?: string;
  /** Epoch ms the payload was fetched (drives "last updated" + soft TTL). */
  readonly fetchedAt: number;
  /** Epoch ms of last read access (drives LRU eviction). */
  readonly lastAccessedAt: number;
  /** Byte length of `value` (denormalized so size accounting is a SUM query). */
  readonly byteLength: number;
}

export interface CacheStore {
  // --- meta (singleton key/value; NOT release-coupled, dropped on cache rebuild/clear) ---
  getMeta(key: string): Promise<string | undefined>;
  setMeta(key: string, value: string): Promise<void>;

  // --- persistent user state (NOT dropped by cache migrations or clearCache) ---
  getUserState(key: string): Promise<string | undefined>;
  setUserState(key: string, value: string): Promise<void>;
  deleteUserState(key: string): Promise<void>;

  // --- entries ---
  put(entry: StoredEntry): Promise<void>;
  get(namespace: CacheNamespace, key: string): Promise<StoredEntry | undefined>;
  /** Update only `lastAccessedAt` for LRU. No-op if the row is gone. */
  touch(namespace: CacheNamespace, key: string, accessedAt: number): Promise<void>;
  delete(namespace: CacheNamespace, key: string): Promise<void>;

  /** Total byte size of all cached entry payloads (for the ceiling). */
  totalBytes(): Promise<number>;
  /** All entries ordered by `lastAccessedAt` ASC (oldest first) — LRU victims. */
  entriesByAccessAsc(): Promise<StoredEntry[]>;

  /** Delete every release-coupled row whose stamp != `activeStamp`. Returns the
   * number of rows removed. This is the global release-stamp invalidation
   * (`docs/decisions-carryover.md`, "Mobile cache and OTA release"). */
  deleteReleaseCoupledExcept(activeStamp: string): Promise<number>;

  // --- migration lifecycle ---
  /** Drop disposable cache tables (entries + meta) — preserves `user_state`. */
  dropAll(): Promise<void>;
  /** (Re)create the empty schema. Idempotent. */
  ensureSchema(): Promise<void>;
  /** Cheap integrity probe; false ⇒ treat as corrupt and rebuild. */
  isHealthy(): Promise<boolean>;
}

/** Meta keys the migration/bootstrap layers own. */
export const META_KEYS = {
  schemaVersion: 'schema_version',
  migrationState: 'migration_state',
  releaseStamp: 'release_stamp',
  releaseId: 'release_id',
  fetchedAt: 'release_fetched_at',
} as const;

/** Persistent user-owned keys kept in `user_state` (never dropped by cache migrations or clearCache). */
export const USER_STATE_KEYS = {
  readerSaved: 'reader.saved_v1',
  readerRecent: 'reader.recent_v1',
  themePreference: 'ui.theme_preference_v1',
  openingSeen: 'opening.seen_v1',
  welcomeDismissed: 'welcome.dismissed_v1',
  locationAutoLocate: 'spatial.auto_locate_v1',
} as const;

export const LEGACY_META_USER_STATE_KEYS: readonly string[] = Object.values(USER_STATE_KEYS);

/**
 * Minimal store surface accepted by user-state callers. Full `CacheStore` implementations
 * supply `getUserState`/`setUserState`; legacy meta-only test doubles remain compatible.
 */
export interface UserStateCapableStore {
  getUserState?(key: string): Promise<string | undefined>;
  setUserState?(key: string, value: string): Promise<void>;
  deleteUserState?(key: string): Promise<void>;
  getMeta?(key: string): Promise<string | undefined>;
  setMeta?(key: string, value: string): Promise<void>;
}

/**
 * Reads a key from persistent `user_state`, falling back once to legacy `cache_meta` if absent
 * and promoting any found value into `user_state` so upgrades never lose saved items or prefs.
 */
export async function readUserStateWithLegacyFallback(
  store: UserStateCapableStore,
  key: string,
): Promise<string | undefined> {
  if (store.getUserState) {
    const current = await store.getUserState(key);
    if (current !== undefined) return current;
    if (store.getMeta) {
      const legacy = await store.getMeta(key);
      if (legacy !== undefined) {
        if (store.setUserState) {
          await store.setUserState(key, legacy).catch(() => {});
        }
        return legacy;
      }
    }
    return undefined;
  }
  return store.getMeta ? store.getMeta(key) : undefined;
}

/** Writes a key to persistent `user_state` (falling back to `setMeta` only on legacy doubles). */
export async function writeUserState(
  store: UserStateCapableStore,
  key: string,
  value: string,
): Promise<void> {
  if (store.setUserState) {
    await store.setUserState(key, value);
    return;
  }
  if (store.setMeta) {
    await store.setMeta(key, value);
  }
}

/**
 * Copies any legacy user-state keys still sitting in `cache_meta` into `user_state` before a
 * destructive cache drop. Best-effort so a corrupt `cache_meta` never blocks cache recovery.
 */
export async function preserveLegacyUserState(store: CacheStore): Promise<void> {
  for (const key of LEGACY_META_USER_STATE_KEYS) {
    try {
      const existing = await store.getUserState(key);
      if (existing !== undefined) continue;
      const legacy = await store.getMeta(key);
      if (legacy !== undefined) {
        await store.setUserState(key, legacy);
      }
    } catch {
      // Corrupt or unreadable legacy meta must never block cache rebuild or clear.
    }
  }
}

export type MigrationState = 'clean' | 'in_progress';
