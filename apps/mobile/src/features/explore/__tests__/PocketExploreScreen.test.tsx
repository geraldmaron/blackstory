import React from 'react';
import { BackHandler, FlatList, StyleSheet, View } from 'react-native';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react-native';

import { TransportError } from '@/data';
import { SEARCH_DEBOUNCE_MS } from '@/features/search/query-normalization';
import {
  buildRuntime,
  fakeReleaseCache,
  flushMicrotasks,
  makeControllableTransport,
  page,
} from '@/features/search/test-support';
import { MIN_TOUCH_TARGET } from '@/ui';
import {
  createLayoutTestWrapper,
  resetTestWindowSize,
  setTestWindowSize,
} from '@/ui/layout/testing';

import { PocketExploreScreen } from '../PocketExploreScreen';

let mockFocused = true;
const mockSnapToIndex = jest.fn();
let latestSheetOnChange: ((index: number) => void) | undefined;
let lastMapEntityIds: string[] = [];

jest.mock('expo-router', () => ({
  useIsFocused: () => mockFocused,
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock('@gorhom/bottom-sheet', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const ReactMod = require('react');
  const { FlatList: RNFlatList, View: RNView } = require('react-native');
  const MockBottomSheet = ReactMod.forwardRef(
    (
      { children, onChange }: { children?: React.ReactNode; onChange?: (index: number) => void },
      ref: React.Ref<{ snapToIndex: (index: number) => void }>,
    ) => {
      latestSheetOnChange = onChange;
      ReactMod.useImperativeHandle(ref, () => ({
        snapToIndex: (index: number) => {
          mockSnapToIndex(index);
          onChange?.(index);
        },
      }));
      return ReactMod.createElement(RNView, { testID: 'mock-bottom-sheet' }, children);
    },
  );
  MockBottomSheet.displayName = 'MockBottomSheet';
  return {
    __esModule: true,
    default: MockBottomSheet,
    BottomSheetFlatList: RNFlatList,
  };
});

jest.mock('@/features/map', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const ReactMod = require('react');
  const { Pressable: RNPressable } = require('react-native');
  return {
    MAP_FAILURE_COPY: {
      'offline-cold-start': { title: 'Offline', description: 'No connection.' },
      'provider-outage': { title: 'Map error', description: 'Could not load map.' },
    },
    PRESET_ZOOM: { locality: 11 },
    US_BOUNDS: { north: 49, south: 24, east: -66, west: -125 },
    zoomForLocationPrecision: () => 9,
    MapAttribution: () => ReactMod.createElement(RNPressable, { testID: 'mock-map-attribution' }),
    MapScreen: ({
      source,
      onFeaturePress,
    }: {
      source: { features: { properties: { entityId: string } }[] };
      onFeaturePress?: (id: string) => void;
    }) => {
      lastMapEntityIds = source.features.map((f) => f.properties.entityId);
      return ReactMod.createElement(RNPressable, {
        testID: 'mock-map-select-e1',
        onPress: () => onFeaturePress?.('e1'),
      });
    },
  };
});

const SAMPLE_SOURCE = {
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature' as const,
      id: 'e1',
      geometry: { type: 'Point' as const, coordinates: [-76.6122, 39.2904] as [number, number] },
      properties: {
        entityId: 'e1',
        displayName: 'Bethel AME Church',
        kind: 'place',
        precision: 'exact',
        confidenceTier: 'high' as const,
        sourceCount: 3,
        status: 'active',
        eraBuckets: ['1840s'],
        stateName: 'Maryland',
        oneLineStory: 'Historic congregation in Baltimore.',
      },
    },
  ],
};

function makeManyFeatures(count: number) {
  return {
    type: 'FeatureCollection' as const,
    features: Array.from({ length: count }, (_, idx) => ({
      type: 'Feature' as const,
      id: `f_${idx}`,
      geometry: {
        type: 'Point' as const,
        coordinates: [-80 + (idx % 10) * 0.1, 35 + Math.floor(idx / 10) * 0.1] as [number, number],
      },
      properties: {
        entityId: `f_${idx}`,
        displayName: `Archive Place ${String(idx + 1).padStart(3, '0')}`,
        kind: 'place',
        precision: 'city',
        confidenceTier: 'medium' as const,
        sourceCount: 1,
      },
    })),
  };
}

function installBackHandlerSpy() {
  type BackHandlerCallback = Parameters<typeof BackHandler.addEventListener>[1];
  const listeners: BackHandlerCallback[] = [];
  const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
    listeners.push(handler);
    return {
      remove: () => {
        const idx = listeners.indexOf(handler);
        if (idx >= 0) listeners.splice(idx, 1);
      },
    };
  });
  return {
    listeners,
    pressBack: async () => {
      let handled = false;
      await act(async () => {
        for (let i = listeners.length - 1; i >= 0; i -= 1) {
          if (listeners[i]?.({} as never)) {
            handled = true;
            break;
          }
        }
      });
      return handled;
    },
    restore: () => spy.mockRestore(),
  };
}

void FlatList;
void View;

const wrapper = createLayoutTestWrapper();

describe('PocketExploreScreen', () => {
  beforeEach(() => {
    mockFocused = true;
    mockSnapToIndex.mockClear();
    latestSheetOnChange = undefined;
    lastMapEntityIds = [];
  });

  afterEach(() => {
    jest.useRealTimers();
    cleanup();
    resetTestWindowSize();
  });

  it('sizes sheetTogglePill at or above MIN_TOUCH_TARGET', async () => {
    const { runtime } = buildRuntime(
      makeControllableTransport({ cooperative: true }).transport,
      fakeReleaseCache('r1'),
    );
    const { getByTestId } = await render(
      <PocketExploreScreen
        source={SAMPLE_SOURCE}
        loadState={{ kind: 'ready' }}
        searchRuntime={runtime}
        onOpenEntity={jest.fn()}
        onOpenUtility={jest.fn()}
      />,
      { wrapper },
    );

    const toggle = getByTestId('pocket-explore-sheet-toggle');
    const flatStyle = StyleSheet.flatten(toggle.props.style);
    expect(flatStyle.minHeight).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
    expect(flatStyle.minWidth).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
  });

  it('handles Android hardware Back by collapsing expanded sheet, clearing search, clearing selection, then falling through', async () => {
    const back = installBackHandlerSpy();
    const { runtime } = buildRuntime(
      makeControllableTransport({ cooperative: true }).transport,
      fakeReleaseCache('r1'),
    );
    try {
      const { getByTestId } = await render(
        <PocketExploreScreen
          source={SAMPLE_SOURCE}
          loadState={{ kind: 'ready' }}
          searchRuntime={runtime}
          onOpenEntity={jest.fn()}
          onOpenUtility={jest.fn()}
        />,
        { wrapper },
      );

      expect(await back.pressBack()).toBe(false);

      await fireEvent.press(getByTestId('mock-map-select-e1'));
      await fireEvent.changeText(getByTestId('pocket-explore-search-input'), 'Bethel');
      expect(mockSnapToIndex).toHaveBeenCalledWith(2);

      expect(await back.pressBack()).toBe(true);
      expect(mockSnapToIndex).toHaveBeenLastCalledWith(1);

      expect(await back.pressBack()).toBe(true);
      expect(getByTestId('pocket-explore-search-input').props.value).toBe('');

      expect(await back.pressBack()).toBe(true);
      expect(await back.pressBack()).toBe(false);
      expect(latestSheetOnChange).toBeDefined();
    } finally {
      back.restore();
    }
  });

  it('does not intercept Android Back when the Explore tab is unfocused', async () => {
    mockFocused = false;
    const back = installBackHandlerSpy();
    const { runtime } = buildRuntime(
      makeControllableTransport({ cooperative: true }).transport,
      fakeReleaseCache('r1'),
    );
    try {
      const { getByTestId } = await render(
        <PocketExploreScreen
          source={SAMPLE_SOURCE}
          loadState={{ kind: 'ready' }}
          searchRuntime={runtime}
          onOpenEntity={jest.fn()}
          onOpenUtility={jest.fn()}
        />,
        { wrapper },
      );

      await fireEvent.changeText(getByTestId('pocket-explore-search-input'), 'Bethel');
      expect(await back.pressBack()).toBe(false);
    } finally {
      back.restore();
    }
  });

  it('centers search chrome and bottom sheet content at maxWidth 760 on tablet viewports', async () => {
    setTestWindowSize({ width: 1024, height: 1366 });
    const { runtime } = buildRuntime(
      makeControllableTransport({ cooperative: true }).transport,
      fakeReleaseCache('r1'),
    );
    const { getByTestId } = await render(
      <PocketExploreScreen
        source={SAMPLE_SOURCE}
        loadState={{ kind: 'ready' }}
        searchRuntime={runtime}
        onOpenEntity={jest.fn()}
        onOpenUtility={jest.fn()}
      />,
      { wrapper },
    );

    const chromeStyle = StyleSheet.flatten(getByTestId('pocket-explore-chrome-inner').props.style);
    expect(chromeStyle.maxWidth).toBe(760);
    expect(chromeStyle.alignSelf).toBe('center');

    const headerStyle = StyleSheet.flatten(getByTestId('pocket-explore-sheet-header').props.style);
    expect(headerStyle.maxWidth).toBe(760);
    expect(headerStyle.alignSelf).toBe('center');

    const listStyle = StyleSheet.flatten(
      getByTestId('pocket-explore-sheet-list').props.contentContainerStyle,
    );
    expect(listStyle.maxWidth).toBe(760);
    expect(listStyle.alignSelf).toBe('center');
  });

  it('keeps quick map kind filtering local without calling /v1/search', async () => {
    jest.useFakeTimers();
    const controllable = makeControllableTransport({ cooperative: true });
    const { runtime } = buildRuntime(controllable.transport, fakeReleaseCache('r1'));
    const { getByTestId } = await render(
      <PocketExploreScreen
        source={SAMPLE_SOURCE}
        loadState={{ kind: 'ready' }}
        searchRuntime={runtime}
        onOpenEntity={jest.fn()}
        onOpenUtility={jest.fn()}
      />,
      { wrapper },
    );

    await fireEvent.press(getByTestId('pocket-explore-lens-place'));
    await act(async () => {
      jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS + 50);
      await flushMicrotasks();
    });

    expect(controllable.calls).toEqual([]);
  });

  it('queries /v1/search, renders unmapped records honestly without a Locate button, syncs map pins, and paginates', async () => {
    jest.useFakeTimers();
    const controllable = makeControllableTransport({ cooperative: true });
    const { runtime } = buildRuntime(controllable.transport, fakeReleaseCache('r1'));
    const { getByTestId, getByText, getAllByTestId, queryByText } = await render(
      <PocketExploreScreen
        source={SAMPLE_SOURCE}
        loadState={{ kind: 'ready' }}
        searchRuntime={runtime}
        onOpenEntity={jest.fn()}
        onOpenUtility={jest.fn()}
      />,
      { wrapper },
    );

    await fireEvent.changeText(getByTestId('pocket-explore-search-input'), 'wheatley');
    await act(async () => {
      jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS + 50);
      await flushMicrotasks();
    });

    expect(controllable.calls[0]).toBe('/v1/search?q=wheatley&pageSize=20');

    await act(async () => {
      controllable.resolveNext(
        page({
          results: [
            {
              id: 'e1',
              kind: 'place',
              displayName: 'Bethel AME Church',
              matchedOn: 'displayName',
              matchedText: 'Bethel AME Church',
              explanation: 'Matched on name.',
              eraBuckets: ['1840s'],
              notabilityLabels: [],
              confidenceTier: 'high',
            },
            {
              id: 'unmapped_person_1',
              kind: 'person',
              displayName: 'Phillis Wheatley',
              matchedOn: 'displayName',
              matchedText: 'Phillis Wheatley',
              explanation: 'Matched on name.',
              eraBuckets: ['1770s'],
              notabilityLabels: [],
              confidenceTier: 'high',
            },
          ],
          facets: {
            kind: { place: 1, person: 1 },
            status: { active: 1, deceased: 1 },
            era: { '1770s': 1, '1840s': 1 },
            theme: { literature: 1 },
            state: { Massachusetts: 1, Maryland: 1 },
            recordMaturity: { enriched: 2 },
            researchCoverage: { substantial: 2 },
          },
          totalMatched: 3,
          hasMore: true,
          nextCursor: 'cursor_p2',
        }),
      );
      await flushMicrotasks();
    });

    await waitFor(() => {
      expect(getByText('Phillis Wheatley')).toBeTruthy();
      expect(
        getByTestId('search-result-no-map-pin', { includeHiddenElements: true }).props.children,
      ).toBe('List only · No map pin');
      expect(getByTestId('pocket-explore-count-label').props.children).toBe(
        '3 records · 1 of 2 loaded on map · 1 list only',
      );
    });

    expect(getAllByTestId('search-result-map-pill')).toHaveLength(1);
    expect(lastMapEntityIds).toEqual(['e1']);

    await fireEvent.press(getByTestId('pocket-explore-filters-toggle'));
    expect(getByTestId('explore-facet-panel')).toBeTruthy();
    expect(getByTestId('facet-kind-event')).toBeTruthy();
    expect(getByTestId('facet-status-deceased')).toBeTruthy();
    expect(getByTestId('explore-facets-breakdown')).toBeTruthy();
    expect(queryByText('Literature: 1')).toBeTruthy();

    await fireEvent.press(getByTestId('pocket-explore-load-more'));
    await act(async () => {
      await flushMicrotasks();
    });
    expect(controllable.calls[1]).toBe('/v1/search?q=wheatley&pageSize=20&cursor=cursor_p2');
  });

  it('sends status filter to /v1/search and surfaces error retry state honestly', async () => {
    jest.useFakeTimers();
    const controllable = makeControllableTransport({ cooperative: true });
    const { runtime } = buildRuntime(controllable.transport, fakeReleaseCache('r1'));
    const { getByTestId, getByText } = await render(
      <PocketExploreScreen
        source={SAMPLE_SOURCE}
        loadState={{ kind: 'ready' }}
        searchRuntime={runtime}
        onOpenEntity={jest.fn()}
        onOpenUtility={jest.fn()}
      />,
      { wrapper },
    );

    await fireEvent.press(getByTestId('pocket-explore-filters-toggle'));
    await fireEvent.press(getByTestId('facet-status-active'));
    await act(async () => {
      jest.advanceTimersByTime(50);
      await flushMicrotasks();
    });

    expect(controllable.calls[0]).toBe('/v1/search?q=&status=active&pageSize=20');

    await act(async () => {
      controllable.rejectNext(
        new TransportError('server error', { kind: 'http', status: 500, attempts: 1 }),
      );
      await flushMicrotasks();
    });

    await waitFor(() => {
      expect(getByText('No cached results offline')).toBeTruthy();
      expect(getByTestId('pocket-explore-retry-search')).toBeTruthy();
    });
  });

  it('allows paging past 120 records in map-browse mode without a silent cap', async () => {
    const { runtime } = buildRuntime(
      makeControllableTransport({ cooperative: true }).transport,
      fakeReleaseCache('r1'),
    );
    const { getByTestId } = await render(
      <PocketExploreScreen
        source={makeManyFeatures(140)}
        loadState={{ kind: 'ready' }}
        searchRuntime={runtime}
        onOpenEntity={jest.fn()}
        onOpenUtility={jest.fn()}
      />,
      { wrapper },
    );

    expect(getByTestId('pocket-explore-count-label').props.children).toBe('140 records on map');
    expect(getByTestId('pocket-explore-sheet-list').props.data).toHaveLength(40);

    await fireEvent.press(getByTestId('pocket-explore-browse-more'));
    expect(getByTestId('pocket-explore-sheet-list').props.data).toHaveLength(80);
    await fireEvent.press(getByTestId('pocket-explore-browse-more'));
    expect(getByTestId('pocket-explore-sheet-list').props.data).toHaveLength(120);
    await fireEvent.press(getByTestId('pocket-explore-browse-more'));
    expect(getByTestId('pocket-explore-sheet-list').props.data).toHaveLength(140);
  });

  it('shows searching state during debounce and avoids false no-map-pin claims when map snapshot failed', async () => {
    jest.useFakeTimers();
    const controllable = makeControllableTransport({ cooperative: true });
    const { runtime } = buildRuntime(controllable.transport, fakeReleaseCache('r1'));
    const { getByTestId, getByText, queryByText } = await render(
      <PocketExploreScreen
        source={{ type: 'FeatureCollection', features: [] }}
        loadState={{ kind: 'error', mode: 'offline-cold-start' }}
        searchRuntime={runtime}
        onOpenEntity={jest.fn()}
        onOpenUtility={jest.fn()}
      />,
      { wrapper },
    );

    await fireEvent.changeText(getByTestId('pocket-explore-search-input'), 'wheatley');
    expect(getByText('Searching the full archive...')).toBeTruthy();
    expect(queryByText('No matching records found')).toBeNull();

    await act(async () => {
      jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS + 50);
      await flushMicrotasks();
    });
    await act(async () => {
      controllable.resolveNext(
        page({
          results: [
            {
              id: 'unmapped_or_unknown_1',
              kind: 'person',
              displayName: 'Phillis Wheatley',
              matchedOn: 'displayName',
              matchedText: 'Phillis Wheatley',
              explanation: 'Matched on name.',
              eraBuckets: ['1770s'],
              notabilityLabels: [],
              confidenceTier: 'high',
            },
          ],
          totalMatched: 1,
          hasMore: false,
        }),
      );
      await flushMicrotasks();
    });

    await waitFor(() => {
      expect(getByText('Phillis Wheatley')).toBeTruthy();
      expect(getByTestId('pocket-explore-count-label').props.children).toBe(
        '1 record · map snapshot unavailable',
      );
    });
    expect(queryByText('List only · No map pin')).toBeNull();
  });

  it('reverses sort order when tapping the active sort pill again (A to Z <-> Z to A, Earliest <-> Latest)', async () => {
    const { runtime } = buildRuntime(
      makeControllableTransport({ cooperative: true }).transport,
      fakeReleaseCache('r1'),
    );
    const multiSource = {
      type: 'FeatureCollection' as const,
      features: [
        {
          type: 'Feature' as const,
          id: 'e-alpha',
          geometry: { type: 'Point' as const, coordinates: [-76.6, 39.2] as [number, number] },
          properties: {
            entityId: 'e-alpha',
            displayName: 'Alpha Hall',
            kind: 'place',
            precision: 'exact',
            confidenceTier: 'low' as const,
            evidenceCount: 1,
            eraBuckets: ['1950s'],
          },
        },
        {
          type: 'Feature' as const,
          id: 'e-zeta',
          geometry: { type: 'Point' as const, coordinates: [-77.0, 38.9] as [number, number] },
          properties: {
            entityId: 'e-zeta',
            displayName: 'Zeta School',
            kind: 'school',
            precision: 'exact',
            confidenceTier: 'high' as const,
            evidenceCount: 8,
            eraBuckets: ['1870s'],
          },
        },
        {
          type: 'Feature' as const,
          id: 'e-undated',
          geometry: { type: 'Point' as const, coordinates: [-78.0, 37.5] as [number, number] },
          properties: {
            entityId: 'e-undated',
            displayName: 'Middle Church',
            kind: 'place',
            precision: 'exact',
            confidenceTier: 'medium' as const,
            evidenceCount: 3,
            eraBuckets: [],
          },
        },
      ],
    };

    const { getByTestId, getByText } = await render(
      <PocketExploreScreen
        source={multiSource}
        loadState={{ kind: 'ready' }}
        searchRuntime={runtime}
        onOpenEntity={jest.fn()}
        onOpenUtility={jest.fn()}
      />,
      { wrapper },
    );

    const listIds = () =>
      (getByTestId('pocket-explore-sheet-list').props.data as { entityId: string }[]).map(
        (item) => item.entityId,
      );

    // Default: Strongest evidence
    expect(listIds()).toEqual(['e-zeta', 'e-undated', 'e-alpha']);

    // Tap active Strongest evidence again -> Least evidenced
    await fireEvent.press(getByTestId('pocket-explore-sort-evidence'));
    expect(getByText('Least evidenced')).toBeTruthy();
    expect(listIds()).toEqual(['e-alpha', 'e-undated', 'e-zeta']);

    // Tap A to Z -> ascending title
    await fireEvent.press(getByTestId('pocket-explore-sort-title'));
    expect(getByText('A to Z')).toBeTruthy();
    expect(listIds()).toEqual(['e-alpha', 'e-undated', 'e-zeta']);

    // Tap A to Z again -> Z to A
    await fireEvent.press(getByTestId('pocket-explore-sort-title'));
    expect(getByText('Z to A')).toBeTruthy();
    expect(listIds()).toEqual(['e-zeta', 'e-undated', 'e-alpha']);

    // Tap Earliest -> 1870s, 1950s, then undated at the end
    await fireEvent.press(getByTestId('pocket-explore-sort-earliest'));
    expect(getByText('Earliest')).toBeTruthy();
    expect(listIds()).toEqual(['e-zeta', 'e-alpha', 'e-undated']);

    // Tap Earliest again -> Latest (1950s, 1870s), undated STILL at the end
    await fireEvent.press(getByTestId('pocket-explore-sort-earliest'));
    expect(getByText('Latest')).toBeTruthy();
    expect(listIds()).toEqual(['e-alpha', 'e-zeta', 'e-undated']);
  });
});
