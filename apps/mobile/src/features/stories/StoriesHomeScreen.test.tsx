import * as Haptics from 'expo-haptics';
import { act, fireEvent, render } from '@testing-library/react-native';
import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';
import { StoriesHomeScreen } from './StoriesHomeScreen';
import { StoryBlocks, StoryReferences } from './StoryBody';

const mockPush = jest.fn();
const mockFeaturedExhibitsShelf = jest.fn((_props: unknown) => null);
jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), replace: jest.fn() },
}));
jest.mock('@/features/exhibits', () => ({
  FeaturedExhibitsShelf: (props: unknown) => mockFeaturedExhibitsShelf(props),
  FEATURED_EXHIBITS: [
    { id: 'cabinet-bed', entityId: 'inv_goode_cabinet_bed', title: 'Cabinet Bed' },
  ],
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

const item = (over: Partial<StoryListItemV1>): StoryListItemV1 => ({
  slug: 'x',
  title: 'X',
  summary: 'A summary.',
  format: 'chapter',
  eraLabel: '1900',
  placeLabel: 'United States',
  publishedAt: '2026-08-01',
  webPath: '/stories/x',
  ...over,
});

const STORIES = [
  item({
    slug: 'the-count',
    title: 'The Count',
    publishedAt: '2026-09-01',
    webPath: '/stories/the-count',
  }),
  item({
    slug: 'buying-a-home',
    title: 'Buying a Home',
    publishedAt: '2026-08-01',
    webPath: '/stories/buying-a-home',
  }),
  item({
    slug: 'abraham-lincoln',
    title: 'Abraham Lincoln',
    format: 'entry',
    collection: { id: 'presidents', label: 'Presidents', position: 16 },
    webPath: '/presidents/abraham-lincoln',
  }),
];

let mockState: unknown = { kind: 'loading' };
const mockRetry = jest.fn();
jest.mock('./use-stories', () => ({
  useStoryList: () => ({ state: mockState, retry: mockRetry }),
}));

describe('StoriesHomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockState = {
      kind: 'ready',
      result: {
        status: 'ready',
        value: { releaseId: 'rel', stories: STORIES },
        freshness: { source: 'network', fetchedAt: 0, degraded: false },
      },
    };
  });

  it('renders the compact Stories masthead without a repeated brand lockup and shows EditorialSkeleton while loading', async () => {
    mockState = { kind: 'loading' };
    const { getByTestId, getByText, getByLabelText, queryByTestId } = await render(
      <StoriesHomeScreen />,
    );
    expect(getByTestId('stories-masthead')).toBeTruthy();
    expect(queryByTestId('edition-brand-lockup')).toBeNull();
    expect(getByText('Stories')).toBeTruthy();
    expect(getByLabelText('Stories from the archive')).toBeTruthy();

    const skeleton = getByTestId('stories-loading-skeleton');
    expect(skeleton.props.accessibilityRole).toBe('progressbar');
    expect(skeleton.props.accessibilityLabel).toBe('Loading stories');
  });

  it('features the newest chapter and keeps presidents off the tab', async () => {
    const { getByTestId, getByText, queryByText } = await render(<StoriesHomeScreen />);
    expect(getByText('Start here')).toBeTruthy();
    expect(getByText('The Count')).toBeTruthy();
    expect(getByText('Buying a Home')).toBeTruthy();
    expect(getByText('2 stories')).toBeTruthy();
    expect(getByTestId('stories-browse-group')).toBeTruthy();
    expect(queryByText('Abraham Lincoln')).toBeNull();
  });

  it('prefers a featured story with front-safe archival cover art over a newer coverless story', async () => {
    mockState = {
      kind: 'ready',
      result: {
        status: 'ready',
        value: {
          releaseId: 'rel',
          stories: [
            item({
              slug: 'coverless-youth-story',
              title: 'Coverless Newer Story',
              publishedAt: '2026-10-01',
              webPath: '/stories/coverless-youth-story',
            }),
            item({
              slug: 'the-count',
              title: 'The Count',
              publishedAt: '2026-09-01',
              webPath: '/stories/the-count',
              heroImage: {
                url: 'https://images.blackstory.app/constitution.jpg',
                alt: 'First page of the Constitution',
                credit: 'National Archives',
              },
            }),
          ],
        },
        freshness: { source: 'network', fetchedAt: 0, degraded: false },
      },
    };
    const { getByTestId } = await render(<StoriesHomeScreen />);
    expect(getByTestId('featured-story-title')).toHaveTextContent('The Count');
  });

  it('opens a story at its site path and offers quick jumps plus Browse rows', async () => {
    const { getByTestId, getByText, queryByText } = await render(<StoriesHomeScreen />);
    await fireEvent.press(getByText('Buying a Home'));
    expect(mockPush).toHaveBeenCalledWith('/stories/buying-a-home');

    await fireEvent.press(getByTestId('stories-jump-presidents'));
    expect(mockPush).toHaveBeenCalledWith('/presidents');

    await fireEvent.press(getByTestId('stories-jump-themes'));
    expect(mockPush).toHaveBeenCalledWith('/themes');

    expect(getByText('Inventions & Models')).toBeTruthy();
    expect(queryByText('3D Exhibits')).toBeNull();
    await fireEvent.press(getByTestId('stories-jump-exhibits'));
    expect(mockPush).toHaveBeenCalledWith('/exhibits');
  });

  it('sorts stories by Oldest and A to Z with selection haptics and clean sort pills', async () => {
    const { getByTestId, getAllByTestId, getByText, queryByText } = await render(
      <StoriesHomeScreen />,
    );

    expect(queryByText('Sort')).toBeNull();
    expect(getByTestId('stories-sort-newest').props.accessibilityState).toEqual({
      checked: true,
    });

    await fireEvent.press(getByTestId('stories-sort-title'));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(getByTestId('stories-sort-title').props.accessibilityState).toEqual({ checked: true });
    expect(getByTestId('stories-filtered-list')).toBeTruthy();
    expect(getByText('Sorted A to Z')).toBeTruthy();

    const cardsAlpha = getAllByTestId(/^story-card-/);
    expect(cardsAlpha.map((c) => c.props.testID)).toEqual([
      'story-card-buying-a-home',
      'story-card-the-count',
    ]);

    await fireEvent.press(getByTestId('stories-sort-oldest'));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(2);
    expect(getByTestId('stories-sort-oldest').props.accessibilityState).toEqual({ checked: true });
    expect(getByText('Oldest first')).toBeTruthy();

    const cardsOldest = getAllByTestId(/^story-card-/);
    expect(cardsOldest.map((c) => c.props.testID)).toEqual([
      'story-card-buying-a-home',
      'story-card-the-count',
    ]);
  });

  it('shows format filter pills only when both chapters and shorter pieces exist', async () => {
    const { queryByTestId, rerender, getByTestId, queryByText } = await render(
      <StoriesHomeScreen />,
    );
    expect(queryByTestId('stories-format-filter')).toBeNull();

    mockState = {
      kind: 'ready',
      result: {
        status: 'ready',
        value: {
          releaseId: 'rel',
          stories: [
            ...STORIES,
            item({
              slug: 'short-note',
              title: 'Short Note',
              format: 'entry',
              publishedAt: '2026-07-01',
              webPath: '/stories/short-note',
            }),
          ],
        },
        freshness: { source: 'network', fetchedAt: 0, degraded: false },
      },
    };
    await rerender(<StoriesHomeScreen />);
    expect(getByTestId('stories-format-filter')).toBeTruthy();

    await fireEvent.press(getByTestId('stories-format-entry'));
    expect(Haptics.selectionAsync).toHaveBeenCalled();
    expect(queryByText('The Count')).toBeNull();
    expect(queryByText('Short Note')).toBeTruthy();
  });

  it('says so when offline with nothing saved', async () => {
    mockState = { kind: 'offline-no-cache' };
    const { findByText } = await render(<StoriesHomeScreen />);
    expect(await findByText('You’re offline')).toBeTruthy();
  });

  it('wires pull-to-refresh to retry and reflects loading state', async () => {
    const { getByTestId, rerender } = await render(<StoriesHomeScreen />);
    const refreshControl = getByTestId('stories-home-scroll').props.refreshControl;
    expect(refreshControl.props.refreshing).toBe(false);

    await act(async () => {
      refreshControl.props.onRefresh();
    });
    expect(mockRetry).toHaveBeenCalledTimes(1);

    mockState = { kind: 'loading' };
    await rerender(<StoriesHomeScreen />);
    expect(getByTestId('stories-home-scroll').props.refreshControl.props.refreshing).toBe(true);
  });

  it('mounts the compact 3D Exhibits shelf on Stories', async () => {
    await render(<StoriesHomeScreen />);
    expect(mockFeaturedExhibitsShelf).toHaveBeenCalledWith(
      expect.objectContaining({
        compact: true,
        onOpenAll: expect.any(Function),
        onOpenExhibit: expect.any(Function),
      }),
    );
  });
});

describe('StoryBlocks', () => {
  it('renders runs with source numbers, list items, and names web-only blocks', async () => {
    const { findByText, getByText, getByLabelText } = await render(
      <>
        <StoryBlocks
          webUrl="https://blackstory.app/presidents/abraham-lincoln"
          blocks={[
            { type: 'heading', level: 2, text: 'The record' },
            {
              type: 'paragraph',
              runs: [
                { t: 'text', text: 'He signed the act.' },
                { t: 'cite', n: 1, refId: 'nara' },
              ],
            },
            { type: 'list', style: 'bullet', items: [[{ t: 'text', text: 'April 16, 1862' }]] },
            { type: 'webOnly', kind: 'figure', caption: 'Wealth per person' },
          ]}
        />
        <StoryReferences
          references={[
            { id: 'nara', label: 'National Archives', url: 'https://www.archives.gov/x' },
          ]}
        />
      </>,
    );
    expect(await findByText('The record')).toBeTruthy();
    expect(getByLabelText('source 1')).toBeTruthy();
    expect(getByText('April 16, 1862')).toBeTruthy();
    expect(getByText('A chart is on the web page')).toBeTruthy();
    expect(getByText('1. National Archives')).toBeTruthy();
  });
});
