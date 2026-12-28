/**
 * Unit and provider tests for the on-device reader library (saved bookmarks & recent items).
 */
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { CACHE_SCHEMA_VERSION, clearCache, createMemoryStore, runMigrations } from '@/data';
import { __resetAppRuntimeForTests, type AppRuntime } from '@/runtime/create-app-runtime';

import {
  MAX_RECENT_ITEMS,
  MAX_SAVED_ITEMS,
  READER_RECENT_KEY,
  READER_SAVED_KEY,
  ReaderLibraryProvider,
  parseRecentItems,
  parseSavedItems,
  useReaderLibrary,
  type ReaderLibraryStore,
  type RecentItem,
  type SavedItem,
} from '../reader-library';

function makeStore(initial?: Record<string, string>): {
  store: ReaderLibraryStore;
  userState: Map<string, string>;
  meta: Map<string, string>;
  getUserState: jest.Mock<Promise<string | undefined>, [string]>;
  setUserState: jest.Mock<Promise<void>, [string, string]>;
  getMeta: jest.Mock<Promise<string | undefined>, [string]>;
  setMeta: jest.Mock<Promise<void>, [string, string]>;
} {
  const userState = new Map<string, string>(Object.entries(initial ?? {}));
  const meta = new Map<string, string>();
  const getUserState = jest.fn(async (key: string) => userState.get(key));
  const setUserState = jest.fn(async (key: string, value: string) => {
    userState.set(key, value);
  });
  const getMeta = jest.fn(async (key: string) => meta.get(key));
  const setMeta = jest.fn(async (key: string, value: string) => {
    meta.set(key, value);
  });
  return {
    store: { getUserState, setUserState, getMeta, setMeta },
    userState,
    meta,
    getUserState,
    setUserState,
    getMeta,
    setMeta,
  };
}

function LibraryProbe() {
  const { saved, recent, isSaved, toggleSaved, removeSaved, recordRecent, clearRecent } =
    useReaderLibrary();

  return (
    <>
      <Text testID="saved-count">{String(saved.length)}</Text>
      <Text testID="recent-count">{String(recent.length)}</Text>
      <Text testID="saved-ids">{saved.map((i) => `${i.kind}:${i.id}`).join(',')}</Text>
      <Text testID="recent-ids">{recent.map((i) => `${i.kind}:${i.id}`).join(',')}</Text>
      <Text testID="is-e1-saved">{isSaved('entity', 'e1') ? 'yes' : 'no'}</Text>
      <Pressable
        testID="toggle-e1"
        onPress={() =>
          toggleSaved({
            id: 'e1',
            kind: 'entity',
            title: 'Bethel AME Church',
            subtitle: 'Baltimore, MD',
            route: '/entity/e1',
          })
        }
      />
      <Pressable
        testID="toggle-s1"
        onPress={() =>
          toggleSaved({
            id: 's1',
            kind: 'story',
            title: 'The Count',
            subtitle: '1860-1870',
            route: '/stories/s1',
          })
        }
      />
      <Pressable testID="remove-e1" onPress={() => removeSaved('entity', 'e1')} />
      <Pressable
        testID="record-e1"
        onPress={() =>
          recordRecent({
            id: 'e1',
            kind: 'entity',
            title: 'Bethel AME Church',
            subtitle: 'Baltimore, MD',
            route: '/entity/e1',
          })
        }
      />
      <Pressable
        testID="record-s1"
        onPress={() =>
          recordRecent({
            id: 's1',
            kind: 'story',
            title: 'The Count',
            route: '/stories/s1',
          })
        }
      />
      <Pressable testID="clear-recent" onPress={clearRecent} />
    </>
  );
}

describe('parseSavedItems & parseRecentItems', () => {
  it('ignores malformed JSON, non-arrays, and invalid entries', () => {
    expect(parseSavedItems(undefined)).toEqual([]);
    expect(parseSavedItems(null)).toEqual([]);
    expect(parseSavedItems('{bad json')).toEqual([]);
    expect(parseSavedItems(JSON.stringify({ not: 'an array' }))).toEqual([]);
    expect(
      parseSavedItems(
        JSON.stringify([
          null,
          { id: '', kind: 'entity', title: 'Bad', route: '/entity/x', savedAt: 1 },
          { id: 'x', kind: 'unknown', title: 'Bad', route: '/entity/x', savedAt: 1 },
          { id: 'x', kind: 'entity', title: 'Bad', route: '/entity/x', savedAt: Number.NaN },
          { id: 'ok', kind: 'story', title: 'Valid Story', route: '/stories/ok', savedAt: 100 },
        ]),
      ),
    ).toEqual([
      { id: 'ok', kind: 'story', title: 'Valid Story', route: '/stories/ok', savedAt: 100 },
    ]);

    expect(parseRecentItems('{bad')).toEqual([]);
  });

  it('deduplicates by kind:id keeping newest first and enforces caps', () => {
    const rawSaved: SavedItem[] = [];
    for (let i = 0; i < MAX_SAVED_ITEMS + 15; i += 1) {
      rawSaved.push({
        id: `e${i}`,
        kind: 'entity',
        title: `Entity ${i}`,
        route: `/entity/e${i}`,
        savedAt: i,
      });
    }
    // Duplicate of e10 with a newer timestamp should win and appear first.
    rawSaved.push({
      id: 'e10',
      kind: 'entity',
      title: 'Entity 10 Updated',
      route: '/entity/e10',
      savedAt: 9999,
    });

    const parsedSaved = parseSavedItems(JSON.stringify(rawSaved));
    expect(parsedSaved).toHaveLength(MAX_SAVED_ITEMS);
    expect(parsedSaved[0]?.id).toBe('e10');
    expect(parsedSaved[0]?.title).toBe('Entity 10 Updated');
    expect(parsedSaved.filter((i) => i.id === 'e10')).toHaveLength(1);

    const rawRecent: RecentItem[] = [];
    for (let i = 0; i < MAX_RECENT_ITEMS + 8; i += 1) {
      rawRecent.push({
        id: `s${i}`,
        kind: 'story',
        title: `Story ${i}`,
        route: `/stories/s${i}`,
        viewedAt: i,
      });
    }
    rawRecent.push({
      id: 's2',
      kind: 'story',
      title: 'Story 2 Again',
      route: '/stories/s2',
      viewedAt: 5000,
    });

    const parsedRecent = parseRecentItems(JSON.stringify(rawRecent));
    expect(parsedRecent).toHaveLength(MAX_RECENT_ITEMS);
    expect(parsedRecent[0]?.id).toBe('s2');
    expect(parsedRecent.filter((i) => i.id === 's2')).toHaveLength(1);
  });
});

describe('ReaderLibraryProvider', () => {
  afterEach(() => {
    __resetAppRuntimeForTests(null);
    jest.restoreAllMocks();
  });

  it('hydrates saved and recent items from local store metadata', async () => {
    const initialSaved: SavedItem[] = [
      {
        id: 'e1',
        kind: 'entity',
        title: 'Bethel AME Church',
        subtitle: 'Baltimore, MD',
        route: '/entity/e1',
        savedAt: 1000,
      },
    ];
    const initialRecent: RecentItem[] = [
      {
        id: 's1',
        kind: 'story',
        title: 'The Count',
        route: '/stories/s1',
        viewedAt: 2000,
      },
    ];
    const { store, getUserState } = makeStore({
      [READER_SAVED_KEY]: JSON.stringify(initialSaved),
      [READER_RECENT_KEY]: JSON.stringify(initialRecent),
    });

    const { getByTestId } = await render(
      <ReaderLibraryProvider store={store}>
        <LibraryProbe />
      </ReaderLibraryProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('saved-count').props.children).toBe('1');
      expect(getByTestId('recent-count').props.children).toBe('1');
      expect(getByTestId('is-e1-saved').props.children).toBe('yes');
    });
    expect(getUserState).toHaveBeenCalledWith(READER_SAVED_KEY);
    expect(getUserState).toHaveBeenCalledWith(READER_RECENT_KEY);
  });

  it('toggles saved, removes saved, records recent with deduplication, and clears recent', async () => {
    const { store, setUserState } = makeStore();

    const { getByTestId } = await render(
      <ReaderLibraryProvider store={store}>
        <LibraryProbe />
      </ReaderLibraryProvider>,
    );

    await fireEvent.press(getByTestId('toggle-e1'));
    expect(getByTestId('is-e1-saved').props.children).toBe('yes');
    expect(getByTestId('saved-ids').props.children).toBe('entity:e1');

    await fireEvent.press(getByTestId('toggle-s1'));
    expect(getByTestId('saved-ids').props.children).toBe('story:s1,entity:e1');

    await fireEvent.press(getByTestId('remove-e1'));
    expect(getByTestId('is-e1-saved').props.children).toBe('no');
    expect(getByTestId('saved-ids').props.children).toBe('story:s1');

    await fireEvent.press(getByTestId('toggle-s1'));
    expect(getByTestId('saved-count').props.children).toBe('0');

    await fireEvent.press(getByTestId('record-e1'));
    await fireEvent.press(getByTestId('record-s1'));
    expect(getByTestId('recent-ids').props.children).toBe('story:s1,entity:e1');

    // Re-recording e1 moves it to the front without duplicating it.
    await fireEvent.press(getByTestId('record-e1'));
    expect(getByTestId('recent-ids').props.children).toBe('entity:e1,story:s1');

    await fireEvent.press(getByTestId('clear-recent'));
    expect(getByTestId('recent-count').props.children).toBe('0');

    await waitFor(() => {
      expect(setUserState).toHaveBeenCalledWith(READER_SAVED_KEY, '[]');
      expect(setUserState).toHaveBeenCalledWith(READER_RECENT_KEY, '[]');
    });
  });

  it('prevents late async hydration from clobbering a user toggle made before hydration resolved', async () => {
    let resolveSaved!: (value: string | undefined) => void;
    const savedPromise = new Promise<string | undefined>((resolve) => {
      resolveSaved = resolve;
    });
    const setUserState = jest.fn(async () => {});
    const store: ReaderLibraryStore = {
      getUserState: jest.fn((key: string) =>
        key === READER_SAVED_KEY ? savedPromise : Promise.resolve(undefined),
      ),
      setUserState,
    };

    const { getByTestId } = await render(
      <ReaderLibraryProvider store={store}>
        <LibraryProbe />
      </ReaderLibraryProvider>,
    );

    // User saves e1 before hydration completes.
    await fireEvent.press(getByTestId('toggle-e1'));
    expect(getByTestId('saved-ids').props.children).toBe('entity:e1');

    // Late hydration resolves with stale older record s99.
    resolveSaved(
      JSON.stringify([
        {
          id: 's99',
          kind: 'story',
          title: 'Stale Story',
          route: '/stories/s99',
          savedAt: 50,
        },
      ]),
    );

    await waitFor(() => {
      expect(setUserState).toHaveBeenCalledWith(READER_SAVED_KEY, expect.stringContaining('"e1"'));
    });
    expect(getByTestId('saved-ids').props.children).toBe('entity:e1');
  });

  it('falls back once to legacy cache_meta bookmarks and promotes them into user_state', async () => {
    const store = createMemoryStore();
    await runMigrations(store, CACHE_SCHEMA_VERSION);
    await store.setMeta(
      READER_SAVED_KEY,
      JSON.stringify([
        { id: 'e1', kind: 'entity', title: 'Bethel AME Church', route: '/entity/e1', savedAt: 10 },
      ]),
    );

    const { getByTestId } = await render(
      <ReaderLibraryProvider store={store}>
        <LibraryProbe />
      </ReaderLibraryProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('is-e1-saved').props.children).toBe('yes');
    });
    expect(await store.getUserState(READER_SAVED_KEY)).toContain('"Bethel AME Church"');
  });

  it('preserves saved bookmarks across CACHE_SCHEMA_VERSION bumps and clearCache()', async () => {
    const store = createMemoryStore();
    await runMigrations(store, CACHE_SCHEMA_VERSION);

    const first = await render(
      <ReaderLibraryProvider store={store}>
        <LibraryProbe />
      </ReaderLibraryProvider>,
    );

    await fireEvent.press(first.getByTestId('toggle-e1'));
    await waitFor(async () => {
      expect(await store.getUserState(READER_SAVED_KEY)).toContain('"e1"');
    });
    first.unmount();

    await runMigrations(store, CACHE_SCHEMA_VERSION + 1);
    await clearCache(store);

    const afterReset = await render(
      <ReaderLibraryProvider store={store}>
        <LibraryProbe />
      </ReaderLibraryProvider>,
    );

    await waitFor(() => {
      expect(afterReset.getByTestId('is-e1-saved').props.children).toBe('yes');
      expect(afterReset.getByTestId('saved-ids').props.children).toBe('entity:e1');
    });
  });

  it('hydrates from getAppRuntime when no store prop is provided', async () => {
    const { store } = makeStore({
      [READER_SAVED_KEY]: JSON.stringify([
        { id: 'e1', kind: 'entity', title: 'Bethel AME', route: '/entity/e1', savedAt: 1 },
      ]),
    });
    __resetAppRuntimeForTests(Promise.resolve({ store } as unknown as AppRuntime));

    const { getByTestId } = await render(
      <ReaderLibraryProvider>
        <LibraryProbe />
      </ReaderLibraryProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('is-e1-saved').props.children).toBe('yes');
    });
  });

  it('returns safe empty no-op defaults outside ReaderLibraryProvider', async () => {
    const { getByTestId } = await render(<LibraryProbe />);
    expect(getByTestId('saved-count').props.children).toBe('0');
    expect(getByTestId('recent-count').props.children).toBe('0');
    expect(getByTestId('is-e1-saved').props.children).toBe('no');

    await fireEvent.press(getByTestId('toggle-e1'));
    await fireEvent.press(getByTestId('record-e1'));
    await fireEvent.press(getByTestId('remove-e1'));
    await fireEvent.press(getByTestId('clear-recent'));
    expect(getByTestId('saved-count').props.children).toBe('0');
    expect(getByTestId('recent-count').props.children).toBe('0');
  });
});
