/**
 * In-memory `CacheStore` (MOB-009 §3).
 *
 * Two jobs:
 *   1. Test double for all cache-policy / migration / invalidation unit tests
 *      (so they run in the node test runner with no native SQLite engine).
 *   2. Degraded, memory-only fallback at runtime when the on-disk DB cannot be
 *      opened (corrupt/locked) — the app stays usable online (`docs/decisions-carryover.md`,
 *      "Mobile cache and OTA release"), it just loses cross-launch offline read.
 *
 * It faithfully models the row/meta semantics of the port. A test can inject
 * faults (`failOn`) to simulate a process kill or an I/O error at a precise
 * point — used by migrations.test.ts to prove mid-migration safety.
 */
import type { CacheNamespace, CacheStore, StoredEntry } from './store';
import { RELEASE_COUPLED_NAMESPACES } from './store';

export type FaultPoint = 'dropAll' | 'ensureSchema' | 'setMeta' | 'put';

export interface MemoryStoreOptions {
  /** Throw once when this operation is next invoked (simulates a crash/IO error). */
  readonly failOnce?: FaultPoint;
  /** Force `isHealthy()` to report corruption. */
  readonly corrupt?: boolean;
}

function rowKey(namespace: CacheNamespace, key: string): string {
  return `${namespace}\0${key}`;
}

export interface MemoryCacheStore extends CacheStore {
  /** Test introspection. */
  readonly _rows: Map<string, StoredEntry>;
  readonly _meta: Map<string, string>;
  readonly _userState: Map<string, string>;
}

export function createMemoryStore(options: MemoryStoreOptions = {}): MemoryCacheStore {
  const rows = new Map<string, StoredEntry>();
  const meta = new Map<string, string>();
  const userState = new Map<string, string>();
  let pendingFault = options.failOnce;
  let corrupt = options.corrupt ?? false;

  function maybeFault(point: FaultPoint): void {
    if (pendingFault === point) {
      pendingFault = undefined; // fire once
      throw new Error(`simulated fault at ${point}`);
    }
  }

  return {
    _rows: rows,
    _meta: meta,
    _userState: userState,

    async getMeta(key) {
      return meta.get(key);
    },
    async setMeta(key, value) {
      maybeFault('setMeta');
      meta.set(key, value);
    },

    async getUserState(key) {
      return userState.get(key);
    },
    async setUserState(key, value) {
      userState.set(key, value);
    },
    async deleteUserState(key) {
      userState.delete(key);
    },

    async put(entry) {
      maybeFault('put');
      rows.set(rowKey(entry.namespace, entry.key), { ...entry });
    },
    async get(namespace, key) {
      const found = rows.get(rowKey(namespace, key));
      return found ? { ...found } : undefined;
    },
    async touch(namespace, key, accessedAt) {
      const k = rowKey(namespace, key);
      const found = rows.get(k);
      if (found) rows.set(k, { ...found, lastAccessedAt: accessedAt });
    },
    async delete(namespace, key) {
      rows.delete(rowKey(namespace, key));
    },

    async totalBytes() {
      let sum = 0;
      for (const row of rows.values()) sum += row.byteLength;
      return sum;
    },
    async entriesByAccessAsc() {
      return [...rows.values()].sort((a, b) => a.lastAccessedAt - b.lastAccessedAt);
    },

    async deleteReleaseCoupledExcept(activeStamp) {
      const coupled = new Set<CacheNamespace>(RELEASE_COUPLED_NAMESPACES);
      let removed = 0;
      for (const [k, row] of rows) {
        if (coupled.has(row.namespace) && row.releaseStamp !== activeStamp) {
          rows.delete(k);
          removed++;
        }
      }
      return removed;
    },

    async dropAll() {
      maybeFault('dropAll');
      rows.clear();
      meta.clear();
      // `userState` is intentionally preserved across cache rebuilds and clears.
      // A full drop-and-rebuild is the ONLY thing that clears corruption —
      // mirrors the real store, where CREATE TABLE IF NOT EXISTS (ensureSchema)
      // cannot repair a corrupt file but a drop-and-recreate can.
      corrupt = false;
    },
    async ensureSchema() {
      maybeFault('ensureSchema');
    },
    async isHealthy() {
      return !corrupt;
    },
  };
}
