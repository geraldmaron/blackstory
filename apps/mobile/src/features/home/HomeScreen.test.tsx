import { StyleSheet } from 'react-native';
import { fireEvent, render, within } from '@testing-library/react-native';
import { MIN_TOUCH_TARGET, themeColors } from '@/ui';
import { HomeScreen } from './HomeScreen';

const mockPush = jest.fn();
const mockLocateNearMe = jest.fn();
const mockHydrateSpatialIfGranted = jest.fn(() => Promise.resolve(null));
const mockStatusBar = jest.fn((_props: unknown) => null);
let mockFocused = true;
let mockAnchor: {
  readonly lat: number;
  readonly lng: number;
  readonly label: string;
  readonly kind: 'device' | 'place';
} | null = null;
let mockCustomMapSource: unknown = null;

jest.mock('expo-status-bar', () => ({
  StatusBar: (props: unknown) => mockStatusBar(props),
}));

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), replace: jest.fn() },
  useIsFocused: () => mockFocused,
}));

jest.mock('expo-image', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return { Image: () => React.createElement(View, { testID: 'expo-image' }) };
});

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

jest.mock('@/features/explore/useExploreMapSource', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { DEMO_MAP_SOURCE } = require('@/features/map/demoMapSource');
  return {
    useExploreMapSource: () => ({
      source: mockCustomMapSource ?? DEMO_MAP_SOURCE,
      loadState: { kind: 'ready' },
      usingDemo: true,
      retry: jest.fn(),
    }),
  };
});

jest.mock('@/features/stories/use-stories', () => ({
  useStoryList: () => ({
    state: {
      kind: 'ready',
      result: {
        value: {
          releaseId: 'rel_1',
          stories: [
            {
              slug: 'the-count',
              title: 'The Count',
              summary: 'How the census counted Black Americans.',
              format: 'chapter',
              eraLabel: '1787 to present',
              placeLabel: 'United States',
              publishedAt: '2026-08-01',
              webPath: '/stories/the-count',
            },
          ],
        },
        freshness: { degraded: false, fetchedAt: Date.now(), source: 'network' },
      },
    },
    retry: jest.fn(),
  }),
}));

jest.mock('@/features/stories', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { Pressable, Text } = require('react-native');
  return {
    listedOnStories: () => true,
    pickFeaturedStory: (stories: readonly unknown[]) => stories[0],
    storyHref: (story: { webPath: string }) => story.webPath,
    FeaturedStoryCard: ({ story, onPress }: { story: { title: string }; onPress: () => void }) =>
      React.createElement(
        Pressable,
        { testID: 'mock-featured-story', onPress },
        React.createElement(Text, null, story.title),
      ),
  };
});

jest.mock('@/features/exhibits', () => ({
  FeaturedExhibitsShelf: () => null,
}));

jest.mock('@/features/saved', () => ({
  ContinueReadingShelf: () => null,
}));

jest.mock('@/lib/spatial', () => ({
  ...jest.requireActual('@/lib/spatial'),
  useSpatialState: () => ({
    anchor: mockAnchor,
    radiusId: '25',
    status: 'idle',
    errorMessage: null,
    anchorSeq: 0,
  }),
  hydrateSpatialIfGranted: () => mockHydrateSpatialIfGranted(),
  locateNearMe: (...args: unknown[]) => mockLocateNearMe(...args),
}));

describe('HomeScreen', () => {
  beforeEach(() => {
    mockFocused = true;
    mockAnchor = null;
    mockCustomMapSource = null;
    mockPush.mockClear();
    mockLocateNearMe.mockReset();
    mockHydrateSpatialIfGranted.mockClear();
    mockStatusBar.mockClear();
  });

  it('renders the Obsidian Ink hero introduction, field walk above the fold, Presidents in More, and colophon', async () => {
    const screen = await render(<HomeScreen />);

    expect(screen.getByTestId('home-hero-band')).toBeTruthy();
    expect(screen.getByTestId('home-hero-headline')).toBeTruthy();
    expect(screen.getByTestId('home-ledger-count')).toBeTruthy();
    expect(screen.getByText(/mapped records across the United States/)).toBeTruthy();
    expect(screen.queryByTestId('home-pillars-grid')).toBeNull();
    expect(screen.getByTestId('home-field-walk')).toBeTruthy();
    expect(screen.getByTestId('home-featured-story')).toBeTruthy();
    expect(screen.getByTestId('home-all-stories-pill')).toBeTruthy();
    expect(screen.queryByTestId('evidence-grade')).toBeNull();
    expect(screen.queryByText(/Proximity on a map is a route, not a cause/)).toBeNull();
    expect(screen.getByText('Presidents')).toBeTruthy();
    expect(screen.getByTestId('home-colophon')).toBeTruthy();
    expect(screen.getByText('Built by Gerald Dagher')).toBeTruthy();
  });

  it('routes to Archive spatial mode on 1-tap Near me and surfaces an accessible Search by town action when denied', async () => {
    mockLocateNearMe.mockResolvedValueOnce({
      kind: 'ok',
      anchor: { kind: 'device', lat: 35.994, lng: -78.899, label: 'Durham, NC' },
    });

    const screen = await render(<HomeScreen />);
    await fireEvent.press(screen.getByTestId('home-near-me-button'));
    expect(mockPush).toHaveBeenCalledWith('/archive');

    mockLocateNearMe.mockResolvedValueOnce({
      kind: 'denied',
      message: 'Location access is off for BlackStory.',
    });
    await fireEvent.press(screen.getByTestId('home-near-me-button'));
    expect(screen.getByTestId('home-location-error')).toBeTruthy();

    const searchByTown = screen.getByTestId('home-search-by-town');
    expect(StyleSheet.flatten(searchByTown.props.style).minHeight).toBe(MIN_TOUCH_TARGET);
    const searchByTownText = within(searchByTown).getByText('Search by town');
    expect(StyleSheet.flatten(searchByTownText.props.style).color).toBe(themeColors.dark.accent);
  });

  it('navigates to Opening, Search, Presidents, and colophon destinations from Home', async () => {
    const screen = await render(<HomeScreen />);

    await fireEvent.press(screen.getByTestId('home-opening-button'));
    expect(mockPush).toHaveBeenCalledWith('/opening');

    await fireEvent.press(screen.getByTestId('home-search-door'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/archive', params: { view: 'list' } });

    await fireEvent.press(screen.getByTestId('home-all-stories-pill'));
    expect(mockPush).toHaveBeenCalledWith('/stories');

    await fireEvent.press(screen.getByText('Presidents'));
    expect(mockPush).toHaveBeenCalledWith('/presidents');

    await fireEvent.press(screen.getByTestId('home-colophon-about'));
    expect(mockPush).toHaveBeenCalledWith('/about');

    await fireEvent.press(screen.getByTestId('home-colophon-methodology'));
    expect(mockPush).toHaveBeenCalledWith('/methodology');

    await fireEvent.press(screen.getByTestId('home-colophon-contact'));
    expect(mockPush).toHaveBeenCalledWith('/support');
  });

  it('hydrates spatial silently on mount and flips StatusBar on hero scroll', async () => {
    const screen = await render(<HomeScreen />);
    expect(mockHydrateSpatialIfGranted).toHaveBeenCalledTimes(1);
    expect(mockStatusBar).toHaveBeenLastCalledWith({ style: 'light' });

    await fireEvent(screen.getByTestId('home-hero-band'), 'layout', {
      nativeEvent: { layout: { height: 340 } },
    });
    await fireEvent.scroll(screen.getByTestId('home-screen-scroll'), {
      nativeEvent: { contentOffset: { y: 310 } },
    });
    expect(mockStatusBar).toHaveBeenLastCalledWith({ style: 'light' });
  });

  it('renders the Around you right now strip with sited mileage when an anchor is active', async () => {
    mockAnchor = { kind: 'device', lat: 40.7282, lng: -73.7949, label: 'Queens, NY' };

    const screen = await render(<HomeScreen />);

    const aroundYou = screen.getByTestId('home-around-you');
    expect(aroundYou).toBeTruthy();
    expect(within(aroundYou).getByText('Around you right now')).toBeTruthy();
    expect(within(aroundYou).getByText('Queens, NY')).toBeTruthy();
    expect(within(aroundYou).getByText('Seed Cultural Institution (Queens, NY)')).toBeTruthy();
    expect(within(aroundYou).getByText('< 0.1 mi', { includeHiddenElements: true })).toBeTruthy();

    await fireEvent.press(screen.getByTestId('home-around-you-item-ent_fixture_place_harlem_ny'));
    expect(mockPush).toHaveBeenCalledWith('/entity/ent_fixture_place_harlem_ny');

    await fireEvent.press(screen.getByTestId('home-around-you-see-all'));
    expect(mockPush).toHaveBeenCalledWith('/archive');
  });

  it('renders the tightened Durham walk subtitle and quiet inline source line without RecordMeter', async () => {
    mockCustomMapSource = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'ent_research_case_20260902_black-wall-street-parrish-street-durham',
          geometry: { type: 'Point', coordinates: [-78.901, 35.995] },
          properties: {
            entityId: 'ent_research_case_20260902_black-wall-street-parrish-street-durham',
            kind: 'place',
            displayName: 'Parrish Street',
            precision: 'street',
            oneLineStory: 'Durham Black Wall Street corridor.',
            confidenceTier: 'medium',
            evidenceCount: 4,
          },
        },
        {
          type: 'Feature',
          id: 'ent_research_case_20260902_mechanics-and-farmers-bank-durham',
          geometry: { type: 'Point', coordinates: [-78.902, 35.996] },
          properties: {
            entityId: 'ent_research_case_20260902_mechanics-and-farmers-bank-durham',
            kind: 'institution',
            displayName: 'Mechanics and Farmers Bank',
            precision: 'institution',
            oneLineStory: 'Black-owned bank chartered in 1907.',
            confidenceTier: 'high',
            evidenceCount: 2,
          },
        },
      ],
    };

    const screen = await render(<HomeScreen />);
    const walkSection = screen.getByTestId('home-field-walk');

    expect(
      within(walkSection).getByText('Four documented records within walking distance in Durham.'),
    ).toBeTruthy();
    expect(
      within(walkSection).queryByText(/Proximity on a map is a route, not a cause/),
    ).toBeNull();
    expect(within(walkSection).getByText('Partly evidenced · 4 sources')).toBeTruthy();
    expect(within(walkSection).getByText('Well evidenced · 2 sources')).toBeTruthy();
    expect(within(walkSection).queryByTestId('evidence-grade')).toBeNull();
  });
});
