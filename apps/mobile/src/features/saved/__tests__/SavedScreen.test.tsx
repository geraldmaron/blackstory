/**
 * Unit tests for SavedScreen and ContinueReadingShelf.
 */
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { ContinueReadingShelf } from '../ContinueReadingShelf';
import {
  READER_RECENT_KEY,
  READER_SAVED_KEY,
  ReaderLibraryProvider,
  type ReaderLibraryStore,
  type RecentItem,
  type SavedItem,
} from '../reader-library';
import { SavedScreen } from '../SavedScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
  },
}));

jest.mock('react-native-safe-area-context', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, style }: { children?: unknown; style?: unknown }) =>
      React.createElement(View, { style }, children as never),
    SafeAreaProvider: ({ children }: { children?: unknown }) => children,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

function makeStore(initial?: { saved?: SavedItem[]; recent?: RecentItem[] }): ReaderLibraryStore {
  const meta = new Map<string, string>();
  if (initial?.saved) meta.set(READER_SAVED_KEY, JSON.stringify(initial.saved));
  if (initial?.recent) meta.set(READER_RECENT_KEY, JSON.stringify(initial.recent));
  return {
    getMeta: jest.fn(async (key: string) => meta.get(key)),
    setMeta: jest.fn(async (key: string, value: string) => {
      meta.set(key, value);
    }),
  };
}

describe('SavedScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('shows empty Saved state with bookmark icon badge and navigates to / from the primary button', async () => {
    const store = makeStore();
    const { getByText, getByTestId } = await render(
      <ReaderLibraryProvider store={store}>
        <SavedScreen />
      </ReaderLibraryProvider>,
    );

    expect(getByTestId('saved-empty-icon', { includeHiddenElements: true })).toBeTruthy();
    expect(getByText('Saved & recent')).toBeTruthy();
    expect(getByText('Nothing saved yet')).toBeTruthy();
    expect(
      getByText('Bookmark any record or story while reading to keep it handy here.'),
    ).toBeTruthy();

    await fireEvent.press(getByText('Explore the archive'));
    expect(mockPush).toHaveBeenCalledWith('/');
  });

  it('lists saved items, opens a route on press, and removes an item', async () => {
    const store = makeStore({
      saved: [
        {
          id: 'e1',
          kind: 'entity',
          title: 'Bethel AME Church',
          subtitle: 'Baltimore, MD',
          route: '/entity/e1',
          savedAt: 200,
        },
        {
          id: 's1',
          kind: 'story',
          title: 'The Count',
          subtitle: '1860-1870',
          route: '/stories/the-count',
          savedAt: 100,
        },
      ],
    });

    const { getByText, getByTestId, queryByText } = await render(
      <ReaderLibraryProvider store={store}>
        <SavedScreen />
      </ReaderLibraryProvider>,
    );

    await waitFor(() => {
      expect(getByText('Bethel AME Church')).toBeTruthy();
      expect(getByText('The Count')).toBeTruthy();
    });

    await fireEvent.press(getByText('Bethel AME Church'));
    expect(mockPush).toHaveBeenCalledWith('/entity/e1');

    await fireEvent.press(getByTestId('remove-saved-entity:e1'));
    expect(queryByText('Bethel AME Church')).toBeNull();
    expect(getByText('The Count')).toBeTruthy();
  });

  it('switches to Recent tab, opens recent routes, and clears recent history', async () => {
    const store = makeStore({
      recent: [
        {
          id: 's2',
          kind: 'story',
          title: 'Buying a Home',
          subtitle: '1934-1968',
          route: '/stories/buying-a-home',
          viewedAt: 500,
        },
      ],
    });

    const { getByText, getByTestId } = await render(
      <ReaderLibraryProvider store={store}>
        <SavedScreen />
      </ReaderLibraryProvider>,
    );

    await fireEvent.press(getByTestId('library-segmented-recent'));
    await waitFor(() => {
      expect(getByText('Buying a Home')).toBeTruthy();
    });

    await fireEvent.press(getByText('Buying a Home'));
    expect(mockPush).toHaveBeenCalledWith('/stories/buying-a-home');

    await fireEvent.press(getByTestId('clear-recent-button'));
    expect(getByTestId('recent-empty-icon', { includeHiddenElements: true })).toBeTruthy();
    expect(getByText('Nothing recent yet')).toBeTruthy();
  });

  it('shows and dismisses the storage/cap notice banner on write failure', async () => {
    const failingStore: ReaderLibraryStore = {
      getUserState: jest.fn(async () =>
        JSON.stringify([
          {
            id: 'e1',
            kind: 'entity',
            title: 'Bethel AME Church',
            route: '/entity/e1',
            savedAt: 200,
          },
        ]),
      ),
      setUserState: jest.fn(async () => {
        throw new Error('SQLITE_FULL');
      }),
    };

    const { getByTestId, queryByTestId } = await render(
      <ReaderLibraryProvider store={failingStore}>
        <SavedScreen />
      </ReaderLibraryProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('remove-saved-entity:e1')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('remove-saved-entity:e1'));
    await waitFor(() => {
      expect(getByTestId('saved-notice-banner')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('saved-notice-dismiss'));
    expect(queryByTestId('saved-notice-banner')).toBeNull();
  });
});

describe('ContinueReadingShelf', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('returns null when both recent and saved are empty', async () => {
    const store = makeStore();
    const { queryByTestId } = await render(
      <ReaderLibraryProvider store={store}>
        <ContinueReadingShelf />
      </ReaderLibraryProvider>,
    );

    expect(queryByTestId('continue-reading-shelf')).toBeNull();
  });

  it('renders up to 5 recent items and wires Library and card presses', async () => {
    const recent: RecentItem[] = Array.from({ length: 7 }, (_, i) => ({
      id: `e${i}`,
      kind: 'entity',
      title: `Record ${i}`,
      subtitle: `City ${i}`,
      route: `/entity/e${i}`,
      viewedAt: 1000 - i,
    }));
    const store = makeStore({ recent });
    const onOpenRoute = jest.fn();
    const onOpenSaved = jest.fn();

    const { getByTestId, queryByTestId } = await render(
      <ReaderLibraryProvider store={store}>
        <ContinueReadingShelf onOpenRoute={onOpenRoute} onOpenSaved={onOpenSaved} />
      </ReaderLibraryProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('continue-reading-rule', { includeHiddenElements: true })).toBeTruthy();
      expect(getByTestId('continue-reading-card-entity:e0')).toBeTruthy();
      expect(getByTestId('continue-reading-card-entity:e4')).toBeTruthy();
    });
    expect(queryByTestId('continue-reading-card-entity:e5')).toBeNull();

    await fireEvent.press(getByTestId('continue-reading-card-entity:e0'));
    expect(onOpenRoute).toHaveBeenCalledWith('/entity/e0');

    await fireEvent.press(getByTestId('continue-reading-library-button'));
    expect(onOpenSaved).toHaveBeenCalledTimes(1);
  });

  it('falls back to saved items when recent is empty and routes via expo-router by default', async () => {
    const store = makeStore({
      saved: [
        {
          id: 'the-count',
          kind: 'story',
          title: 'The Count',
          subtitle: '1860-1870',
          route: '/stories/the-count',
          savedAt: 100,
        },
      ],
    });

    const { getByTestId } = await render(
      <ReaderLibraryProvider store={store}>
        <ContinueReadingShelf />
      </ReaderLibraryProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('continue-reading-card-story:the-count')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('continue-reading-card-story:the-count'));
    expect(mockPush).toHaveBeenCalledWith('/stories/the-count');

    await fireEvent.press(getByTestId('continue-reading-library-button'));
    expect(mockPush).toHaveBeenCalledWith('/saved');
  });
});
