/**
 * Cache bootstrap wiring (MOB-009 §3; `docs/decisions-carryover.md`, "Mobile cache and OTA
 * release": drop-and-rebuild, and the cache-disabled fallback).
 *
 * Opens the on-disk cache, runs migrations, and — critically — NEVER crashes the
 * app if the store is unavailable or corrupt beyond a single rebuild. The
 * degradation ladder:
 *
 *   1. Open expo-sqlite + run migrations. If migrations detect an incomplete or
 *      corrupt state they drop-and-rebuild (migrations.ts). Normal path.
 *   2. If opening/migrating THROWS (unrecoverable file corruption, locked DB),
 *      delete the on-disk file and retry once from scratch.
 *   3. If it still fails, fall back to an IN-MEMORY store: the app runs
 *      online-only with no cross-launch offline read (the removed ADR's rollback note,
 *      restated in `docs/decisions-carryover.md`, "Mobile cache and OTA release": disabling
 *      the persistent cache degrades to online-only fetching). This is honest degradation,
 *      not a crash.
 *
 * The native imports live behind factory callbacks so this module — and the
 * tests that exercise the degradation ladder — never load a native module
 * directly.
 */
import { runMigrations, type MigrationOutcome } from './db/migrations';
import { createMemoryStore } from './db/memory-store';
import type { UserStateBacking } from './db/sqlite-store';
import type { CacheStore } from './db/store';

export type CacheMode = 'sqlite' | 'memory-fallback';

export interface OpenCacheResult {
  readonly store: CacheStore;
  readonly mode: CacheMode;
  readonly migration?: MigrationOutcome;
  /** Set when we fell back to memory; carries the reason for observability. */
  readonly fallbackReason?: string;
}

export interface OpenCacheDeps {
  /** Opens/creates the SQLite-backed store. Throws on unrecoverable failure. */
  openSqliteStore: () => Promise<CacheStore>;
  /** Nukes ONLY the disposable on-disk cache DB file (never `blackstory-user.db`). */
  deleteDatabaseFile?: () => Promise<void>;
  /**
   * Optional isolated persistent user-state backing (`blackstory-user.db`). When supplied,
   * even a `memory-fallback` for the disposable cache keeps bookmarks and preferences durable.
   */
  userStateBacking?: UserStateBacking;
}

function attachUserStateBacking(
  memoryStore: CacheStore,
  backing: UserStateBacking | undefined,
): CacheStore {
  if (!backing) return memoryStore;
  return {
    ...memoryStore,
    getUserState: (key) => backing.getUserState(key),
    setUserState: (key, value) => backing.setUserState(key, value),
    deleteUserState: (key) => backing.deleteUserState(key),
  };
}

export async function openCache(deps: OpenCacheDeps): Promise<OpenCacheResult> {
  try {
    const store = await deps.openSqliteStore();
    const migration = await runMigrations(store);
    return { store, mode: 'sqlite', migration };
  } catch (firstError) {
    // Attempt a hard reset of the disposable cache file, then retry once.
    if (deps.deleteDatabaseFile) {
      try {
        await deps.deleteDatabaseFile();
        const store = await deps.openSqliteStore();
        const migration = await runMigrations(store);
        return { store, mode: 'sqlite', migration };
      } catch {
        // fall through to memory
      }
    }
    const store = attachUserStateBacking(createMemoryStore(), deps.userStateBacking);
    await runMigrations(store);
    return {
      store,
      mode: 'memory-fallback',
      fallbackReason: firstError instanceof Error ? firstError.name : 'unknown',
    };
  }
}
