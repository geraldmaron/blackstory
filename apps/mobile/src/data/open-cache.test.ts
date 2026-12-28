import { openCache } from './open-cache';
import { createMemoryStore } from './db/memory-store';
import { createSqliteStore, type UserStateBacking } from './db/sqlite-store';
import type { SqliteDatabase } from './db/sqlite-database';
import { META_KEYS, USER_STATE_KEYS } from './db/store';

describe('openCache degradation ladder (carryover: "Mobile cache and OTA release")', () => {
  it('opens SQLite and runs migrations on the happy path', async () => {
    const store = createMemoryStore();
    const result = await openCache({ openSqliteStore: async () => store });
    expect(result.mode).toBe('sqlite');
    expect(result.migration?.action).toBe('rebuilt'); // first launch
    expect(result.store).toBe(store);
  });

  it('deletes a corrupt DB file and retries once before succeeding', async () => {
    let attempts = 0;
    let deleted = false;
    const good = createMemoryStore();
    const result = await openCache({
      openSqliteStore: async () => {
        attempts++;
        if (attempts === 1) throw new Error('SQLITE_CORRUPT');
        return good;
      },
      deleteDatabaseFile: async () => {
        deleted = true;
      },
    });
    expect(deleted).toBe(true);
    expect(result.mode).toBe('sqlite');
    expect(result.store).toBe(good);
  });

  it('falls back to an in-memory store (no crash) when SQLite is unrecoverable', async () => {
    const result = await openCache({
      openSqliteStore: async () => {
        throw new Error('SQLITE_CANTOPEN');
      },
      deleteDatabaseFile: async () => {
        throw new Error('still broken');
      },
    });
    expect(result.mode).toBe('memory-fallback');
    expect(result.fallbackReason).toBe('Error');
    // The fallback store is usable and migrated.
    expect(await result.store.getMeta(META_KEYS.migrationState)).toBe('clean');
  });

  it('preserves isolated userStateBacking across cache deletion and memory-fallback', async () => {
    const userState = new Map<string, string>([[USER_STATE_KEYS.readerSaved, '[{"id":"keep-1"}]']]);
    const userStateBacking: UserStateBacking = {
      getUserState: async (k) => userState.get(k),
      setUserState: async (k, v) => {
        userState.set(k, v);
      },
      deleteUserState: async (k) => {
        userState.delete(k);
      },
    };

    const result = await openCache({
      openSqliteStore: async () => {
        throw new Error('SQLITE_CORRUPT');
      },
      deleteDatabaseFile: async () => {
        // Simulates deleting blackstory-cache.db only; blackstory-user.db is untouched.
      },
      userStateBacking,
    });

    expect(result.mode).toBe('memory-fallback');
    expect(await result.store.getUserState(USER_STATE_KEYS.readerSaved)).toBe('[{"id":"keep-1"}]');
    await result.store.setUserState(USER_STATE_KEYS.readerSaved, '[{"id":"keep-2"}]');
    expect(userState.get(USER_STATE_KEYS.readerSaved)).toBe('[{"id":"keep-2"}]');
  });

  it('promotes legacy cache-DB user_state rows into isolated userStateDb on read', async () => {
    const legacyTable = new Map<string, string>([
      [USER_STATE_KEYS.readerSaved, '[{"id":"legacy-1"}]'],
    ]);
    const isolatedTable = new Map<string, string>();

    const makeFakeDb = (map: Map<string, string>): SqliteDatabase => ({
      execAsync: async () => {},
      runAsync: async (sql, params) => {
        if (sql.includes('INSERT INTO')) {
          map.set(String(params[0]), String(params[1]));
        } else if (sql.includes('DELETE FROM')) {
          map.delete(String(params[0]));
        }
        return { lastInsertRowId: 1, changes: 1 };
      },
      getFirstAsync: async <T>(_sql: string, params: readonly (string | number | null)[]) => {
        const value = map.get(String(params[0]));
        return (value !== undefined ? { value } : null) as T | null;
      },
      getAllAsync: async () => [],
      closeAsync: async () => {},
    });

    const store = createSqliteStore(makeFakeDb(legacyTable), makeFakeDb(isolatedTable));
    expect(await store.getUserState(USER_STATE_KEYS.readerSaved)).toBe('[{"id":"legacy-1"}]');
    // Promoted into isolated DB; clearing legacy DB leaves isolated DB intact.
    legacyTable.clear();
    expect(await store.getUserState(USER_STATE_KEYS.readerSaved)).toBe('[{"id":"legacy-1"}]');
  });
});
