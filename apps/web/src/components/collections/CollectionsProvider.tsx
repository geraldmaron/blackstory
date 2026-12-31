'use client';

/**
 * Local-first saved records store and drawer for the public web shell (P-05: no account required).
 *
 * Hydrates from `localStorage` (`blackstory.saved.v1`) after mount so SSR and initial hydration
 * always match `EMPTY_COLLECTION`, then syncs across tabs via the `storage` event.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBookmark } from '@fortawesome/free-solid-svg-icons';
import {
  clearCollection,
  COLLECTIONS_STORAGE_KEY,
  EMPTY_COLLECTION,
  readCollection,
  saveRecord,
  savedIds,
  unsaveRecord,
  writeCollection,
  type SavedCollection,
  type SavedRecord,
} from '../../lib/collections/store';
import { formatApa, formatChicago, formatMla } from '../../lib/citation/format';
import { CollectionsDrawer, type CitationStyle } from '../patterns/CollectionsDrawer';
import { ToastStack, useToasts } from '../patterns/Toast';

void React;

export type SaveRecordInput = Omit<SavedRecord, 'savedAt'>;

type CollectionsContextValue = {
  readonly collection: SavedCollection;
  readonly hydrated: boolean;
  readonly savedSet: ReadonlySet<string>;
  readonly toggle: (record: SaveRecordInput) => void;
  readonly openDrawer: () => void;
};

const EMPTY_SET: ReadonlySet<string> = new Set();

const DEFAULT_CONTEXT: CollectionsContextValue = {
  collection: EMPTY_COLLECTION,
  hydrated: false,
  savedSet: EMPTY_SET,
  toggle: () => {},
  openDrawer: () => {},
};

const CollectionsContext = createContext<CollectionsContextValue>(DEFAULT_CONTEXT);

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function recordUrl(href: string): string {
  const safePath = href.startsWith('/') && !href.startsWith('//') ? href : '/';
  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://blackstory.app');
  try {
    return new URL(safePath, origin).toString();
  } catch {
    return safePath;
  }
}

function formatPlainCitation(record: SavedRecord, style: CitationStyle, accessed: Date): string {
  const input = {
    title: record.name,
    url: recordUrl(record.href),
    accessed,
  };
  const parts =
    style === 'APA'
      ? formatApa(input)
      : style === 'Chicago'
        ? formatChicago(input)
        : formatMla(input);
  return parts.map((part) => (typeof part === 'string' ? part : part.i)).join('');
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function CollectionsProvider({ children }: { readonly children: ReactNode }) {
  const [collection, setCollection] = useState<SavedCollection>(EMPTY_COLLECTION);
  const [hydrated, setHydrated] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [citationStyle, setCitationStyle] = useState<CitationStyle>('MLA');
  const [undoRecords, setUndoRecords] = useState<readonly SavedRecord[] | null>(null);
  const { toasts, show, dismiss } = useToasts();
  const collectionRef = useRef<SavedCollection>(collection);
  collectionRef.current = collection;
  const toastSeqRef = useRef(0);

  const notify = useCallback(
    (message: string) => {
      toastSeqRef.current += 1;
      show({
        id: `collections-${toastSeqRef.current}`,
        message,
      });
    },
    [show],
  );

  useEffect(() => {
    setCollection(readCollection(getStorage()));
    setHydrated(true);

    const onStorage = (event: StorageEvent) => {
      if (event.key !== COLLECTIONS_STORAGE_KEY && event.key !== null) return;
      // Another tab mutated the list; clear stale undo state so Undo cannot overwrite it.
      setUndoRecords(null);
      setCollection(readCollection(getStorage()));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const commit = useCallback((next: SavedCollection) => {
    collectionRef.current = next;
    setCollection(next);
    writeCollection(getStorage(), next);
  }, []);

  const save = useCallback(
    (input: SaveRecordInput) => {
      const hasLng = typeof input.lng === 'number' && Number.isFinite(input.lng);
      const hasLat = typeof input.lat === 'number' && Number.isFinite(input.lat);
      const { lng: _lng, lat: _lat, ...rest } = input;
      const record: SavedRecord = {
        ...rest,
        ...(hasLng && hasLat ? { lng: input.lng, lat: input.lat } : {}),
        savedAt: new Date().toISOString(),
      };
      setUndoRecords(null);
      commit(saveRecord(collectionRef.current, record));
      notify(`Saved "${input.name}" on this device.`);
    },
    [commit, notify],
  );

  const remove = useCallback(
    (id: string) => {
      const existing = collectionRef.current.records.find((entry) => entry.id === id);
      setUndoRecords(null);
      commit(unsaveRecord(collectionRef.current, id));
      if (existing) {
        notify(`Removed "${existing.name}" from saved records.`);
      }
    },
    [commit, notify],
  );

  const toggle = useCallback(
    (input: SaveRecordInput) => {
      const exists = collectionRef.current.records.some((entry) => entry.id === input.id);
      if (exists) remove(input.id);
      else save(input);
    },
    [remove, save],
  );

  const clear = useCallback(() => {
    const previous = collectionRef.current.records;
    if (previous.length === 0) return;
    setUndoRecords(previous);
    commit(clearCollection());
    notify(
      previous.length === 1
        ? 'Cleared 1 saved record.'
        : `Cleared ${previous.length} saved records.`,
    );
  }, [commit, notify]);

  const undoClear = useCallback(() => {
    if (!undoRecords || undoRecords.length === 0) return;
    const current = collectionRef.current.records;
    const currentIds = new Set(current.map((entry) => entry.id));
    const merged: SavedCollection = {
      version: collectionRef.current.version,
      records: [...current, ...undoRecords.filter((entry) => !currentIds.has(entry.id))],
    };
    setUndoRecords(null);
    commit(merged);
    notify(
      merged.records.length === 1
        ? 'Restored 1 saved record.'
        : `Restored ${undoRecords.length} saved records.`,
    );
  }, [commit, notify, undoRecords]);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    setUndoRecords(null);
  }, []);

  const savedSet = useMemo(() => savedIds(collection), [collection]);

  const handleCopyCitations = useCallback(
    async (style: CitationStyle) => {
      const snapshot = collectionRef.current.records;
      if (snapshot.length === 0) return;
      const accessed = new Date();
      const text = snapshot
        .map((record) => formatPlainCitation(record, style, accessed))
        .join('\n');
      const ok = await copyText(text);
      notify(
        ok
          ? snapshot.length === 1
            ? `Copied 1 ${style} citation.`
            : `Copied ${snapshot.length} ${style} citations.`
          : 'Clipboard is unavailable in this browser.',
      );
    },
    [notify],
  );

  const handleCopyGeoJson = useCallback(
    async (text: string, unmappable: number) => {
      const ok = await copyText(text);
      if (!ok) {
        notify('Clipboard is unavailable in this browser.');
        return;
      }
      const suffix =
        unmappable === 0
          ? ''
          : unmappable === 1
            ? ' 1 record without a published point was omitted.'
            : ` ${unmappable} records without a published point were omitted.`;
      notify(`Copied saved records as GeoJSON.${suffix}`);
    },
    [notify],
  );

  const value = useMemo<CollectionsContextValue>(
    () => ({
      collection,
      hydrated,
      savedSet,
      toggle,
      openDrawer,
    }),
    [collection, hydrated, savedSet, toggle, openDrawer],
  );

  return (
    <CollectionsContext.Provider value={value}>
      {children}
      <CollectionsDrawer
        open={drawerOpen}
        onClose={closeDrawer}
        collection={collection}
        onRemove={remove}
        onClear={clear}
        undoClearedCount={undoRecords?.length ?? 0}
        onUndoClear={undoClear}
        citationStyle={citationStyle}
        onChangeCitationStyle={setCitationStyle}
        onCopyCitations={(_text, style) => {
          void handleCopyCitations(style);
        }}
        onCopyGeoJson={(text, unmappable) => {
          void handleCopyGeoJson(text, unmappable);
        }}
      />
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </CollectionsContext.Provider>
  );
}

export function useCollections(): CollectionsContextValue {
  return useContext(CollectionsContext);
}

export function SaveRecordButton({
  record,
  className = 'bs-btn',
}: {
  readonly record: SaveRecordInput;
  readonly className?: string;
}) {
  const { hydrated, savedSet, toggle } = useCollections();
  const saved = hydrated && savedSet.has(record.id);

  return (
    <button
      type="button"
      className={className}
      aria-pressed={saved}
      aria-label={
        saved
          ? `Remove ${record.name} from saved records on this device`
          : `Save ${record.name} on this device`
      }
      onClick={() => toggle(record)}
    >
      <FontAwesomeIcon icon={faBookmark} className="bs-ico" aria-hidden="true" />
      <span>{saved ? 'Saved' : 'Save'}</span>
    </button>
  );
}
