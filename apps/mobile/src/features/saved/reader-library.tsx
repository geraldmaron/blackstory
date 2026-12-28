/**
 * Local-only reader library: bookmarked records/stories and recently viewed items.
 *
 * Persisted strictly on-device in the isolated persistent `user_state` table via `getAppRuntime()`
 * (with automatic one-time fallback migration from legacy `cache_meta` / `blackstory-cache.db`),
 * so cache schema rebuilds, cache corruption recovery, and `clearCache()` never erase bookmarks or
 * reading history.
 *
 * Durability invariants:
 * - Mutations made before async SQLite hydration settles are queued as deltas and replayed on top
 *   of the hydrated list, so cold-launch taps never wipe previously saved items.
 * - Writes per key are serialized and coalesced so rapid toggle bursts never overwrite newer state
 *   with an older out-of-order SQLite write.
 * - Persisted routes are strictly validated against internal BlackStory route prefixes before load
 *   or navigation.
 * - Saving an entity triggers a best-effort background prefetch into the release cache so Explore
 *   bookmarks are more likely to remain readable offline.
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

export const MAX_SAVED_ITEMS = 500;
export const MAX_RECENT_ITEMS = 10;

const ALLOWED_ROUTE_PREFIXES = [
  '/entity/',
  '/stories/',
  '/presidents/',
  '/law/',
  '/books/',
] as const;

const CAP_NOTICE_MESSAGE = `Saved limit (${MAX_SAVED_ITEMS}) reached. The oldest saved item was removed to make room.`;
const STORAGE_ERROR_MESSAGE =
  'Could not save changes to device storage. Changes will stay for this session only.';

export type ReaderLibraryStore = UserStateCapableStore;

export interface ReaderLibraryContextValue {
  readonly saved: readonly SavedItem[];
  readonly recent: readonly RecentItem[];
  readonly maxSavedItems: number;
  readonly lastNotice: string | null;
  readonly clearNotice: () => void;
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
  /** Optional hook fired when an item is newly added to Saved (overrides default runtime prefetch). */
  readonly onItemSaved?: (item: SavedItem) => void;
}

export function libraryItemKey(kind: LibraryItemKind, id: string): string {
  return `${kind}:${id}`;
}

/** Canonical internal route for saving or recording an entity across all mobile surfaces. */
export function entityLibraryRoute(id: string): string {
  return `/entity/${encodeURIComponent(id.trim())}`;
}

/**
 * Validates that a persisted or supplied library route is a safe, canonical internal app path.
 * Rejects external URLs, schemes, protocol-relative paths, parent-directory traversals, and
 * control/whitespace characters.
 */
export function sanitizeLibraryRoute(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return undefined;
  if (/[\s\u0000-\u001f\u007f]/.test(trimmed)) return undefined;
  if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.includes(':')) return undefined;
  const pathname = trimmed.split(/[?#]/, 1)[0] ?? '';
  if (
    !ALLOWED_ROUTE_PREFIXES.some(
      (prefix) => pathname.startsWith(prefix) && pathname.length > prefix.length,
    )
  ) {
    return undefined;
  }
  return trimmed;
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
 * Defensively parses serialized saved items. Ignores malformed JSON, invalid entries, or unsafe
 * routes, deduplicates by `${kind}:${id}`, sorts newest first, and caps at `MAX_SAVED_ITEMS`.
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
    const safeRoute = sanitizeLibraryRoute(record.route);
    if (
      !isNonEmptyString(record.id) ||
      !isLibraryItemKind(record.kind) ||
      !isNonEmptyString(record.title) ||
      !safeRoute ||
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
      route: safeRoute,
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
 * Defensively parses serialized recent items. Ignores malformed JSON, invalid entries, or unsafe
 * routes, deduplicates by `${kind}:${id}`, sorts newest first, and caps at `MAX_RECENT_ITEMS`.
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
    const safeRoute = sanitizeLibraryRoute(record.route);
    if (
      !isNonEmptyString(record.id) ||
      !isLibraryItemKind(record.kind) ||
      !isNonEmptyString(record.title) ||
      !safeRoute ||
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
      route: safeRoute,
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

type SavedPendingOp =
  | { readonly type: 'toggle'; readonly item: SavedItem }
  | { readonly type: 'remove'; readonly kind: LibraryItemKind; readonly id: string };

type RecentPendingOp =
  { readonly type: 'record'; readonly item: RecentItem } | { readonly type: 'clear' };

function applySavedOp(
  current: readonly SavedItem[],
  op: SavedPendingOp,
): { readonly next: SavedItem[]; readonly evicted: boolean; readonly added?: SavedItem } {
  if (op.type === 'remove') {
    const key = libraryItemKey(op.kind, op.id);
    const next = current.filter((entry) => libraryItemKey(entry.kind, entry.id) !== key);
    return { next, evicted: false };
  }
  const key = libraryItemKey(op.item.kind, op.item.id);
  const exists = current.some((entry) => libraryItemKey(entry.kind, entry.id) === key);
  if (exists) {
    return {
      next: current.filter((entry) => libraryItemKey(entry.kind, entry.id) !== key),
      evicted: false,
    };
  }
  const combined = [op.item, ...current];
  const evicted = combined.length > MAX_SAVED_ITEMS;
  return {
    next: combined.slice(0, MAX_SAVED_ITEMS),
    evicted,
    added: op.item,
  };
}

function applyRecentOp(current: readonly RecentItem[], op: RecentPendingOp): RecentItem[] {
  if (op.type === 'clear') return [];
  const key = libraryItemKey(op.item.kind, op.item.id);
  const filtered = current.filter((entry) => libraryItemKey(entry.kind, entry.id) !== key);
  return [op.item, ...filtered].slice(0, MAX_RECENT_ITEMS);
}

const ReaderLibraryContext = createContext<ReaderLibraryContextValue | null>(null);

const noop = () => {};
const alwaysFalse = () => false;

const DEFAULT_READER_LIBRARY: ReaderLibraryContextValue = {
  saved: [],
  recent: [],
  maxSavedItems: MAX_SAVED_ITEMS,
  lastNotice: null,
  clearNotice: noop,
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

function persistState(
  store: ReaderLibraryStore | undefined,
  key: string,
  value: string,
): Promise<void> {
  return store
    ? writeUserState(store, key, value)
    : getAppRuntime().then(({ store: runtimeStore }) => writeUserState(runtimeStore, key, value));
}

const inflightPrefetches = new Set<string>();

/**
 * Best-effort offline cache warm-up when a reader saves an entity (for instance directly from an
 * Explore card without opening detail first). Uses the existing `fetchEntityDetail` pipeline so
 * offline checks, release stamps, never-cache rules, and LRU ceilings apply unchanged.
 */
function prefetchSavedEntity(entityId: string): void {
  if (inflightPrefetches.has(entityId)) return;
  inflightPrefetches.add(entityId);
  void import('@/features/entity/dataClient')
    .then(async ({ createRuntimeEntityDataDeps, fetchEntityDetail }) => {
      const deps = await createRuntimeEntityDataDeps();
      if (!deps.connectivity.isOnline()) return;
      await fetchEntityDetail(entityId, deps);
    })
    .catch(() => {
      // Prefetch is strictly opportunistic; never block or fail a bookmark.
    })
    .finally(() => {
      inflightPrefetches.delete(entityId);
    });
}

type KeyWriteSlot = {
  inFlight: boolean;
  pendingPayload: string | null;
};

export function ReaderLibraryProvider({
  children,
  store,
  onItemSaved,
}: ReaderLibraryProviderProps) {
  const [saved, setSaved] = useState<readonly SavedItem[]>([]);
  const [recent, setRecent] = useState<readonly RecentItem[]>([]);
  const [lastNotice, setLastNotice] = useState<string | null>(null);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Mirrors state for synchronous rapid updates without placing side effects in setState updaters.
  const savedRef = useRef<readonly SavedItem[]>([]);
  const recentRef = useRef<readonly RecentItem[]>([]);

  // Tracks hydration completion and buffers any mutations performed before SQLite finishes loading
  // so cold-launch taps merge onto persisted items rather than wiping them.
  const savedHydratedRef = useRef(false);
  const recentHydratedRef = useRef(false);
  const pendingSavedOpsRef = useRef<SavedPendingOp[]>([]);
  const pendingRecentOpsRef = useRef<RecentPendingOp[]>([]);

  // Per-key serialized, coalescing write queue: at most one write in flight per key at a time,
  // and queued mutations always coalesce to the latest snapshot so out-of-order writes cannot win.
  const writeSlotsRef = useRef<Record<string, KeyWriteSlot>>({});

  const clearNotice = useCallback(() => {
    setLastNotice(null);
  }, []);

  const enqueueWrite = useCallback(
    (key: string, payload: string) => {
      let slot = writeSlotsRef.current[key];
      if (!slot) {
        slot = { inFlight: false, pendingPayload: null };
        writeSlotsRef.current[key] = slot;
      }
      slot.pendingPayload = payload;
      if (slot.inFlight) return;

      const drain = () => {
        const nextPayload = slot.pendingPayload;
        if (nextPayload === null) {
          slot.inFlight = false;
          return;
        }
        slot.pendingPayload = null;
        slot.inFlight = true;
        void persistState(store, key, nextPayload)
          .then(() => {
            if (mountedRef.current) {
              setLastNotice((prev) => (prev === STORAGE_ERROR_MESSAGE ? null : prev));
            }
          })
          .catch(() => {
            if (mountedRef.current) {
              setLastNotice(STORAGE_ERROR_MESSAGE);
            }
          })
          .finally(() => {
            drain();
          });
      };

      drain();
    },
    [store],
  );

  useEffect(() => {
    let canceled = false;
    savedHydratedRef.current = false;
    recentHydratedRef.current = false;
    pendingSavedOpsRef.current = [];
    pendingRecentOpsRef.current = [];

    const finishSavedHydration = (hydrated: SavedItem[]) => {
      if (canceled) return;
      savedHydratedRef.current = true;
      const pendingOps = pendingSavedOpsRef.current;
      pendingSavedOpsRef.current = [];

      if (pendingOps.length === 0) {
        savedRef.current = hydrated;
        setSaved(hydrated);
        return;
      }

      let merged = hydrated;
      let anyEvicted = false;
      for (const op of pendingOps) {
        const res = applySavedOp(merged, op);
        merged = res.next;
        if (res.evicted) anyEvicted = true;
      }
      savedRef.current = merged;
      setSaved(merged);
      if (anyEvicted) setLastNotice(CAP_NOTICE_MESSAGE);
      enqueueWrite(READER_SAVED_KEY, JSON.stringify(merged));
    };

    const finishRecentHydration = (hydrated: RecentItem[]) => {
      if (canceled) return;
      recentHydratedRef.current = true;
      const pendingOps = pendingRecentOpsRef.current;
      pendingRecentOpsRef.current = [];

      if (pendingOps.length === 0) {
        recentRef.current = hydrated;
        setRecent(hydrated);
        return;
      }

      let merged = hydrated;
      for (const op of pendingOps) {
        merged = applyRecentOp(merged, op);
      }
      recentRef.current = merged;
      setRecent(merged);
      enqueueWrite(READER_RECENT_KEY, JSON.stringify(merged));
    };

    void readState(store, READER_SAVED_KEY)
      .then((raw) => finishSavedHydration(parseSavedItems(raw)))
      .catch(() => finishSavedHydration([]));

    void readState(store, READER_RECENT_KEY)
      .then((raw) => finishRecentHydration(parseRecentItems(raw)))
      .catch(() => finishRecentHydration([]));

    return () => {
      canceled = true;
    };
  }, [store, enqueueWrite]);

  const savedKeys = useMemo(
    () => new Set(saved.map((item) => libraryItemKey(item.kind, item.id))),
    [saved],
  );

  const isSaved = useCallback(
    (kind: LibraryItemKind, id: string) => savedKeys.has(libraryItemKey(kind, id)),
    [savedKeys],
  );

  const notifyItemSaved = useCallback(
    (item: SavedItem) => {
      if (onItemSaved) {
        onItemSaved(item);
        return;
      }
      // Only auto-prefetch when running against the live app runtime (not injected unit-test stores).
      if (!store && item.kind === 'entity') {
        prefetchSavedEntity(item.id);
      }
    },
    [onItemSaved, store],
  );

  const toggleSaved = useCallback(
    (item: LibraryItemInput) => {
      const id = item.id.trim();
      const title = item.title.trim();
      const route = sanitizeLibraryRoute(item.route);
      if (!id || !title || !route) return;

      const subtitle = normalizeSubtitle(item.subtitle);
      const created: SavedItem = {
        id,
        kind: item.kind,
        title,
        ...(subtitle ? { subtitle } : {}),
        route,
        savedAt: Date.now(),
      };
      const op: SavedPendingOp = { type: 'toggle', item: created };
      const { next, evicted, added } = applySavedOp(savedRef.current, op);

      savedRef.current = next;
      setSaved(next);
      if (evicted) setLastNotice(CAP_NOTICE_MESSAGE);
      if (added) notifyItemSaved(added);

      if (!savedHydratedRef.current) {
        pendingSavedOpsRef.current.push(op);
        return;
      }
      enqueueWrite(READER_SAVED_KEY, JSON.stringify(next));
    },
    [enqueueWrite, notifyItemSaved],
  );

  const removeSaved = useCallback(
    (kind: LibraryItemKind, id: string) => {
      const trimmedId = id.trim();
      if (!trimmedId) return;

      const op: SavedPendingOp = { type: 'remove', kind, id: trimmedId };
      const current = savedRef.current;
      const { next } = applySavedOp(current, op);

      if (!savedHydratedRef.current) {
        pendingSavedOpsRef.current.push(op);
        if (next.length !== current.length) {
          savedRef.current = next;
          setSaved(next);
        }
        return;
      }

      if (next.length === current.length) return;
      savedRef.current = next;
      setSaved(next);
      enqueueWrite(READER_SAVED_KEY, JSON.stringify(next));
    },
    [enqueueWrite],
  );

  const recordRecent = useCallback(
    (item: LibraryItemInput) => {
      const id = item.id.trim();
      const title = item.title.trim();
      const route = sanitizeLibraryRoute(item.route);
      if (!id || !title || !route) return;

      const subtitle = normalizeSubtitle(item.subtitle);
      const created: RecentItem = {
        id,
        kind: item.kind,
        title,
        ...(subtitle ? { subtitle } : {}),
        route,
        viewedAt: Date.now(),
      };
      const op: RecentPendingOp = { type: 'record', item: created };
      const next = applyRecentOp(recentRef.current, op);

      recentRef.current = next;
      setRecent(next);

      if (!recentHydratedRef.current) {
        pendingRecentOpsRef.current.push(op);
        return;
      }
      enqueueWrite(READER_RECENT_KEY, JSON.stringify(next));
    },
    [enqueueWrite],
  );

  const clearRecent = useCallback(() => {
    const op: RecentPendingOp = { type: 'clear' };
    recentRef.current = [];
    setRecent([]);

    if (!recentHydratedRef.current) {
      pendingRecentOpsRef.current.push(op);
      return;
    }
    enqueueWrite(READER_RECENT_KEY, JSON.stringify([]));
  }, [enqueueWrite]);

  const value = useMemo<ReaderLibraryContextValue>(
    () => ({
      saved,
      recent,
      maxSavedItems: MAX_SAVED_ITEMS,
      lastNotice,
      clearNotice,
      isSaved,
      toggleSaved,
      removeSaved,
      recordRecent,
      clearRecent,
    }),
    [
      saved,
      recent,
      lastNotice,
      clearNotice,
      isSaved,
      toggleSaved,
      removeSaved,
      recordRecent,
      clearRecent,
    ],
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
