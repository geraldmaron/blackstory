import React from 'react';
import { BackHandler, FlatList, StyleSheet, View } from 'react-native';
import { act, cleanup, fireEvent, render } from '@testing-library/react-native';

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
    PRESET_ZOOM: { locality: 11 },
    US_BOUNDS: { north: 49, south: 24, east: -66, west: -125 },
    zoomForLocationPrecision: () => 9,
    MapAttribution: () => ReactMod.createElement(RNPressable, { testID: 'mock-map-attribution' }),
    MapScreen: ({ onFeaturePress }: { onFeaturePress?: (id: string) => void }) =>
      ReactMod.createElement(RNPressable, {
        testID: 'mock-map-select-e1',
        onPress: () => onFeaturePress?.('e1'),
      }),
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
        oneLineStory: 'Historic congregation in Baltimore.',
      },
    },
  ],
};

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

// Keep unused imports referenced for TypeScript strict mode under mocks.
void FlatList;
void View;

const wrapper = createLayoutTestWrapper();

describe('PocketExploreScreen', () => {
  beforeEach(() => {
    mockFocused = true;
    mockSnapToIndex.mockClear();
    latestSheetOnChange = undefined;
  });

  afterEach(() => {
    cleanup();
    resetTestWindowSize();
  });

  it('sizes sheetTogglePill at or above MIN_TOUCH_TARGET', async () => {
    const { getByTestId } = await render(
      <PocketExploreScreen
        source={SAMPLE_SOURCE}
        loadState={{ kind: 'ready' }}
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
    try {
      const { getByTestId } = await render(
        <PocketExploreScreen
          source={SAMPLE_SOURCE}
          loadState={{ kind: 'ready' }}
          onOpenEntity={jest.fn()}
          onOpenUtility={jest.fn()}
        />,
        { wrapper },
      );

      // Nothing expanded/selected/searched: Back falls through to OS.
      expect(await back.pressBack()).toBe(false);

      // Select an entity and enter a search query (typing also expands the sheet to index 2).
      await fireEvent.press(getByTestId('mock-map-select-e1'));
      await fireEvent.changeText(getByTestId('pocket-explore-search-input'), 'Bethel');
      expect(mockSnapToIndex).toHaveBeenCalledWith(2);

      // First Back press collapses the expanded sheet to index 1.
      expect(await back.pressBack()).toBe(true);
      expect(mockSnapToIndex).toHaveBeenLastCalledWith(1);

      // Second Back press clears the active search query.
      expect(await back.pressBack()).toBe(true);
      expect(getByTestId('pocket-explore-search-input').props.value).toBe('');

      // Third Back press clears the active selection.
      expect(await back.pressBack()).toBe(true);

      // Fourth Back press falls through because nothing remains to dismiss.
      expect(await back.pressBack()).toBe(false);

      // Sanity check that sheet onChange was captured.
      expect(latestSheetOnChange).toBeDefined();
    } finally {
      back.restore();
    }
  });

  it('does not intercept Android Back when the Explore tab is unfocused', async () => {
    mockFocused = false;
    const back = installBackHandlerSpy();
    try {
      const { getByTestId } = await render(
        <PocketExploreScreen
          source={SAMPLE_SOURCE}
          loadState={{ kind: 'ready' }}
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
    const { getByTestId } = await render(
      <PocketExploreScreen
        source={SAMPLE_SOURCE}
        loadState={{ kind: 'ready' }}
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
});
