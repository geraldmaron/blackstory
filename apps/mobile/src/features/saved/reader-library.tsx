/**
 * Local-only reader library: bookmarked records/stories and recently viewed items.
 *
 * Persisted strictly on-device in the persistent `user_state` table via `getAppRuntime()`
 * (with automatic one-time fallback migration from legacy `cache_meta`), so cache schema
 * rebuilds and `clearCache()` never erase bookmarks or reading history. Zero account, zero
 * sync, zero tracking. Degrades cleanly to safe no-op defaults outside `ReaderLibraryProvider`
 * so standalone screen unit tests never crash.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  readUserStateWithLegacyFallback,
  writeUserState,
  type UserStateCapableStore,
} from '@/data';
import { getAppRuntime } from '@/runtime/create-app-runtime';

export type LibraryItemKind = 'entity' | 'story';

export type SavedItem = {
  readonly id: string;
  readonly kind: LibraryItemKind;
  readonly title: string;
  readonly subtitle?: string;
  readonly route: string;
  readonly savedAt: number;
};

export type RecentItem = {
  readonly id: string;
  readonly kind: LibraryItemKind;
  readonly title: string;
  readonly subtitle?: string;
  readonly route: string;
  readonly viewedAt: number;
};

export type LibraryItemInput = {
  readonly id: string;
  readonly kind: LibraryItemKind;
  readonly title: string;
  readonly subtitle?: string;
  readonly route: string;
};

export const READER_SAVED_KEY = 'reader.saved_v1';
export const READER_RECENT_KEY = 'reader.recent_v1';

export const MAX_SAVED_ITEMS = 100;
export const MAX_RECENT_ITEMS = 10;

export type ReaderLibraryStore = UserStateCapableStore;

export interface ReaderLibraryContextValue {
  readonly saved: readonly SavedItem[];
  readonly recent: readonly RecentItem[];
  readonly isSaved: (kind: LibraryItemKind, id: string) => boolean;
  readonly toggleSaved: (item: LibraryItemInput) => void;
  readonly removeSaved: (kind: LibraryItemKind, id: string) => void;
  readonly recordRecent: (item: LibraryItemInput) => void;
  readonly clearRecent: () => void;
}

export interface ReaderLibraryProviderProps {
  readonly children: ReactNode;
  /** Optional store injection for tests and injected-runtime composition roots. */
  readonly store?: ReaderLibraryStore;
}

export function libraryItemKey(kind: LibraryItemKind, id: string): string {
  return `${kind}:${id}`;
}

function isLibraryItemKind(value: unknown): value is LibraryItemKind {
  return value === 'entity' || value === 'story';
}

function normalizeSubtitle(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Defensively parses serialized saved items. Ignores malformed JSON or invalid entries,
 * deduplicates by `${kind}:${id}`, sorts newest first, and caps at `MAX_SAVED_ITEMS`.
 */
export function parseSavedItems(raw: string | null | undefined): SavedItem[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const valid: SavedItem[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    if (
      !isNonEmptyString(record.id) ||
      !isLibraryItemKind(record.kind) ||
      !isNonEmptyString(record.title) ||
      !isNonEmptyString(record.route) ||
      typeof record.savedAt !== 'number' ||
      !Number.isFinite(record.savedAt)
    ) {
      continue;
    }
    const subtitle = normalizeSubtitle(record.subtitle);
    valid.push({
      id: record.id.trim(),
      kind: record.kind,
      title: record.title.trim(),
      ...(subtitle ? { subtitle } : {}),
      route: record.route.trim(),
      savedAt: record.savedAt,
    });
  }

  valid.sort((a, b) => b.savedAt - a.savedAt);

  const seen = new Set<string>();
  const deduped: SavedItem[] = [];
  for (const item of valid) {
    const key = libraryItemKey(item.kind, item.id);
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= MAX_SAVED_ITEMS) break;
  }
  return deduped;
}

/**
 * Defensively parses serialized recent items. Ignores malformed JSON or invalid entries,
 * deduplicates by `${kind}:${id}`, sorts newest first, and caps at `MAX_RECENT_ITEMS`.
 */
export function parseRecentItems(raw: string | null | undefined): RecentItem[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const valid: RecentItem[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    if (
      !isNonEmptyString(record.id) ||
      !isLibraryItemKind(record.kind) ||
      !isNonEmptyString(record.title) ||
      !isNonEmptyString(record.route) ||
      typeof record.viewedAt !== 'number' ||
      !Number.isFinite(record.viewedAt)
    ) {
      continue;
    }
    const subtitle = normalizeSubtitle(record.subtitle);
    valid.push({
      id: record.id.trim(),
      kind: record.kind,
      title: record.title.trim(),
      ...(subtitle ? { subtitle } : {}),
      route: record.route.trim(),
      viewedAt: record.viewedAt,
    });
  }

  valid.sort((a, b) => b.viewedAt - a.viewedAt);

  const seen = new Set<string>();
  const deduped: RecentItem[] = [];
  for (const item of valid) {
    const key = libraryItemKey(item.kind, item.id);
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= MAX_RECENT_ITEMS) break;
  }
  return deduped;
}

const ReaderLibraryContext = createContext<ReaderLibraryContextValue | null>(null);

const noop = () => {};
const alwaysFalse = () => false;

const DEFAULT_READER_LIBRARY: ReaderLibraryContextValue = {
  saved: [],
  recent: [],
  isSaved: alwaysFalse,
  toggleSaved: noop,
  removeSaved: noop,
  recordRecent: noop,
  clearRecent: noop,
};

function readState(
  store: ReaderLibraryStore | undefined,
  key: string,
): Promise<string | undefined> {
  return store
    ? readUserStateWithLegacyFallback(store, key)
    : getAppRuntime().then(({ store: runtimeStore }) =>
        readUserStateWithLegacyFallback(runtimeStore, key),
      );
}

function writeState(store: ReaderLibraryStore | undefined, key: string, value: string): void {
  const write = store
    ? writeUserState(store, key, value)
    : getAppRuntime().then(({ store: runtimeStore }) => writeUserState(runtimeStore, key, value));
  void write.catch(() => {
    // Persistence is best-effort; keep the in-memory library for this session.
  });
}

export function ReaderLibraryProvider({ children, store }: ReaderLibraryProviderProps) {
  const [saved, setSaved] = useState<readonly SavedItem[]>([]);
  const [recent, setRecent] = useState<readonly RecentItem[]>([]);

  // Mirrors state for synchronous rapid updates without placing side effects in setState updaters.
  const savedRef = useRef<readonly SavedItem[]>([]);
  const recentRef = useRef<readonly RecentItem[]>([]);
  // Prevents late-resolving hydration reads from clobbering user mutations made before hydration resolved.
  const savedMutatedRef = useRef(false);
  const recentMutatedRef = useRef(false);

  useEffect(() => {
    let canceled = false;

    void readState(store, READER_SAVED_KEY)
      .then((raw) => {
        if (canceled || savedMutatedRef.current) return;
        const parsed = parseSavedItems(raw);
        if (parsed.length > 0) {
          savedRef.current = parsed;
          setSaved(parsed);
        }
      })
      .catch(() => {
        // Runtime or SQLite may be unavailable in tests or degraded boots; stay empty.
      });

    void readState(store, READER_RECENT_KEY)
      .then((raw) => {
        if (canceled || recentMutatedRef.current) return;
        const parsed = parseRecentItems(raw);
        if (parsed.length > 0) {
          recentRef.current = parsed;
          setRecent(parsed);
        }
      })
      .catch(() => {
        // Runtime or SQLite may be unavailable in tests or degraded boots; stay empty.
      });

    return () => {
      canceled = true;
    };
  }, [store]);

  const savedKeys = useMemo(
    () => new Set(saved.map((item) => libraryItemKey(item.kind, item.id))),
    [saved],
  );

  const isSaved = useCallback(
    (kind: LibraryItemKind, id: string) => savedKeys.has(libraryItemKey(kind, id)),
    [savedKeys],
  );

  const toggleSaved = useCallback(
    (item: LibraryItemInput) => {
      const id = item.id.trim();
      const title = item.title.trim();
      const route = item.route.trim();
      if (!id || !title || !route) return;

      savedMutatedRef.current = true;
      const key = libraryItemKey(item.kind, id);
      const current = savedRef.current;
      const exists = current.some((entry) => libraryItemKey(entry.kind, entry.id) === key);

      let next: SavedItem[];
      if (exists) {
        next = current.filter((entry) => libraryItemKey(entry.kind, entry.id) !== key);
      } else {
        const subtitle = normalizeSubtitle(item.subtitle);
        const created: SavedItem = {
          id,
          kind: item.kind,
          title,
          ...(subtitle ? { subtitle } : {}),
          route,
          savedAt: Date.now(),
        };
        next = [created, ...current].slice(0, MAX_SAVED_ITEMS);
      }

      savedRef.current = next;
      setSaved(next);
      writeState(store, READER_SAVED_KEY, JSON.stringify(next));
    },
    [store],
  );

  const removeSaved = useCallback(
    (kind: LibraryItemKind, id: string) => {
      const trimmedId = id.trim();
      if (!trimmedId) return;

      const key = libraryItemKey(kind, trimmedId);
      const current = savedRef.current;
      const next = current.filter((entry) => libraryItemKey(entry.kind, entry.id) !== key);
      if (next.length === current.length) return;

      savedMutatedRef.current = true;
      savedRef.current = next;
      setSaved(next);
      writeState(store, READER_SAVED_KEY, JSON.stringify(next));
    },
    [store],
  );

  const recordRecent = useCallback(
    (item: LibraryItemInput) => {
      const id = item.id.trim();
      const title = item.title.trim();
      const route = item.route.trim();
      if (!id || !title || !route) return;

      recentMutatedRef.current = true;
      const key = libraryItemKey(item.kind, id);
      const subtitle = normalizeSubtitle(item.subtitle);
      const created: RecentItem = {
        id,
        kind: item.kind,
        title,
        ...(subtitle ? { subtitle } : {}),
        route,
        viewedAt: Date.now(),
      };
      const filtered = recentRef.current.filter(
        (entry) => libraryItemKey(entry.kind, entry.id) !== key,
      );
      const next = [created, ...filtered].slice(0, MAX_RECENT_ITEMS);

      recentRef.current = next;
      setRecent(next);
      writeState(store, READER_RECENT_KEY, JSON.stringify(next));
    },
    [store],
  );

  const clearRecent = useCallback(() => {
    recentMutatedRef.current = true;
    recentRef.current = [];
    setRecent([]);
    writeState(store, READER_RECENT_KEY, JSON.stringify([]));
  }, [store]);

  const value = useMemo<ReaderLibraryContextValue>(
    () => ({
      saved,
      recent,
      isSaved,
      toggleSaved,
      removeSaved,
      recordRecent,
      clearRecent,
    }),
    [saved, recent, isSaved, toggleSaved, removeSaved, recordRecent, clearRecent],
  );

  return <ReaderLibraryContext.Provider value={value}>{children}</ReaderLibraryContext.Provider>;
}

/**
 * Reads and updates the on-device reader library. Outside `ReaderLibraryProvider`, returns safe
 * empty no-op defaults so standalone screen tests never crash.
 */
export function useReaderLibrary(): ReaderLibraryContextValue {
  return useContext(ReaderLibraryContext) ?? DEFAULT_READER_LIBRARY;
}
