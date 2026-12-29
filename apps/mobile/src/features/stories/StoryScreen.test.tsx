/**
 * StoryScreen — tactile haptic feedback on Save/Share, portrait framing & Commons thumbnail
 * fallback on hero exhibits, deferred StoryProgress reveal on scroll, and PresidentDetailScorecard
 * mounting on president entries.
 */
import * as Haptics from 'expo-haptics';
import { Share } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import type { StoryV1 } from '@repo/public-contracts/v1/story';

import { StoryScreen } from './StoryScreen';

const mockExpoImageProps: Record<string, unknown>[] = [];
const mockScorecard = jest.fn((_props: { slug: string; title: string }) => null);

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn() },
}));

jest.mock('expo-image', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    Image: (props: Record<string, unknown>) => {
      mockExpoImageProps.push(props);
      return React.createElement(View, { testID: 'expo-image' });
    },
  };
});

jest.mock('./PresidentDetailScorecard', () => ({
  PresidentDetailScorecard: (props: { slug: string; title: string }) => mockScorecard(props),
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

const mockToggleSaved = jest.fn();
let mockSaved = false;

jest.mock('@/features/saved', () => ({
  useReaderLibrary: () => ({
    saved: [],
    recent: [],
    isSaved: () => mockSaved,
    toggleSaved: mockToggleSaved,
    removeSaved: jest.fn(),
    recordRecent: jest.fn(),
    clearRecent: jest.fn(),
  }),
}));

const CHAPTER_STORY: StoryV1 = {
  releaseId: 'rel_2026_08_01',
  slug: 'the-count',
  title: 'The Count',
  summary: 'Census tallies across generations.',
  format: 'chapter',
  eraLabel: '1790–2020',
  placeLabel: 'United States',
  publishedAt: '2026-08-01',
  webPath: '/stories/the-count',
  body: [{ type: 'paragraph', runs: [{ t: 'text', text: 'Opening line.' }] }],
  references: [],
  contributors: [],
};

const BIDEN_ORIGINAL =
  'https://upload.wikimedia.org/wikipedia/commons/6/68/Joe_Biden_presidential_portrait.jpg';

const PRESIDENT_STORY: StoryV1 = {
  releaseId: 'rel_2026_08_01',
  slug: 'joe-biden',
  title: 'Joe Biden',
  summary: 'Forty-sixth president of the United States.',
  format: 'entry',
  eraLabel: '2021–2025',
  placeLabel: 'United States',
  publishedAt: '2026-08-01',
  webPath: '/presidents/joe-biden',
  collection: {
    id: 'presidents',
    label: 'Presidents',
    position: 46,
    positionLabel: '46th President',
  },
  heroImage: {
    url: BIDEN_ORIGINAL,
    alt: 'Official portrait photograph of Joe Biden',
    credit: 'White House Photo Office, 2021',
  },
  body: [{ type: 'paragraph', runs: [{ t: 'text', text: 'Opening line.' }] }],
  references: [{ id: 'ref-1', label: 'White House', url: 'https://www.whitehouse.gov' }],
  contributors: [],
};

let mockCurrentStory: StoryV1 = CHAPTER_STORY;
let mockIsLoading = false;

jest.mock('./use-stories', () => ({
  useStory: () => ({
    state: mockIsLoading
      ? { kind: 'loading' }
      : {
          kind: 'ready',
          result: {
            status: 'ready',
            value: mockCurrentStory,
            freshness: { source: 'network', fetchedAt: 0, degraded: false },
          },
        },
    retry: jest.fn(),
  }),
}));

describe('StoryScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockExpoImageProps.length = 0;
    mockSaved = false;
    mockIsLoading = false;
    mockCurrentStory = CHAPTER_STORY;
  });

  it('renders EditorialSkeleton while the story is loading', async () => {
    mockIsLoading = true;
    const { getByTestId } = await render(<StoryScreen slug="the-count" base="/stories" />);

    const skeleton = getByTestId('story-loading-skeleton');
    expect(skeleton.props.accessibilityRole).toBe('progressbar');
    expect(skeleton.props.accessibilityLabel).toBe('Loading the story');
  });

  it('triggers success haptic when saving a story and light impact when removing it', async () => {
    const { getByTestId, rerender } = await render(
      <StoryScreen slug="the-count" base="/stories" />,
    );

    await fireEvent.press(getByTestId('story-save-button'));
    expect(mockToggleSaved).toHaveBeenCalledTimes(1);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(
      Haptics.NotificationFeedbackType.Success,
    );

    jest.clearAllMocks();
    mockSaved = true;
    await rerender(<StoryScreen slug="the-count" base="/stories" />);

    await fireEvent.press(getByTestId('story-save-button'));
    expect(mockToggleSaved).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
  });

  it('shares the story link and triggers light haptic on Share button press', async () => {
    const shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    const { getByTestId } = await render(<StoryScreen slug="the-count" base="/stories" />);

    await fireEvent.press(getByTestId('story-share-button'));
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    expect(shareSpy).toHaveBeenCalledWith({
      title: 'The Count',
      message: 'The Count: https://blackstory.app/stories/the-count',
      url: 'https://blackstory.app/stories/the-count',
    });
    shareSpy.mockRestore();
  });

  it('hides StoryProgress at scroll y=0 and reveals it after scrolling down', async () => {
    const { getByTestId, queryByTestId } = await render(
      <StoryScreen slug="the-count" base="/stories" />,
    );

    expect(queryByTestId('story-progress')).toBeNull();

    await fireEvent.scroll(getByTestId('story-scroll'), {
      nativeEvent: {
        contentOffset: { x: 0, y: 200 },
        contentSize: { width: 390, height: 2800 },
        layoutMeasurement: { width: 390, height: 800 },
      },
    });

    expect(getByTestId('story-progress')).toBeTruthy();
  });

  it('frames portrait entries at 4/5 cover top-aligned and mounts PresidentDetailScorecard', async () => {
    mockCurrentStory = PRESIDENT_STORY;
    const { getByTestId } = await render(<StoryScreen slug="joe-biden" base="/presidents" />);

    expect(mockScorecard).toHaveBeenCalledWith({ slug: 'joe-biden', title: 'Joe Biden' });

    const frame = getByTestId('story-image-frame');
    const flatStyle = Array.isArray(frame.props.style)
      ? Object.assign({}, ...frame.props.style)
      : frame.props.style;
    expect(flatStyle.aspectRatio).toBeCloseTo(4 / 5, 4);

    expect(mockExpoImageProps[0]?.contentFit).toBe('cover');
    expect(mockExpoImageProps[0]?.contentPosition).toBe('top');
    expect(mockExpoImageProps[0]?.source).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/6/68/Joe_Biden_presidential_portrait.jpg/500px-Joe_Biden_presidential_portrait.jpg',
    );

    await act(async () => {
      (mockExpoImageProps[0]?.onError as () => void)();
    });
    expect(mockExpoImageProps[mockExpoImageProps.length - 1]?.source).toBe(BIDEN_ORIGINAL);
  });

  it('does not mount PresidentDetailScorecard on regular stories', async () => {
    await render(<StoryScreen slug="the-count" base="/stories" />);
    expect(mockScorecard).not.toHaveBeenCalled();
  });

  it('opens a navigable full-screen lightbox across story Blender renderings and keeps quiet images non-expandable', async () => {
    mockCurrentStory = {
      ...CHAPTER_STORY,
      slug: 'blacks-and-politics',
      title: 'Blacks and Politics',
      webPath: '/stories/blacks-and-politics',
      body: [
        {
          type: 'image',
          image: {
            url: 'https://media.blackstory.app/exhibits/politics-plate-1.webp',
            alt: 'Diagram of Black representation in Congress from 1870 to 2025',
            credit: 'BlackStory Studio',
            width: 1600,
            height: 900,
          },
          caption: 'Representation across eras.',
        },
        {
          type: 'image',
          image: {
            url: 'https://media.blackstory.app/exhibits/politics-plate-2.webp',
            alt: 'Chart of post-1965 Southern voter registration gains',
            credit: 'U.S. Commission on Civil Rights',
            width: 1600,
            height: 900,
          },
          caption: 'Post-1965 registration surge.',
        },
        {
          type: 'image',
          image: {
            url: 'https://media.blackstory.app/exhibits/quiet-memorial.webp',
            alt: 'Massacre site marker',
            credit: 'Historical Archive',
            width: 1200,
            height: 800,
          },
          caption: 'Quiet memorial marker.',
        },
      ],
    };

    const { getAllByTestId, getByTestId, getByText, queryByTestId } = await render(
      <StoryScreen slug="blacks-and-politics" base="/stories" />,
    );

    // Only the 2 non-quiet plates expose the Full screen button (P-04 keeps harm-adjacent quiet).
    const expandButtons = getAllByTestId('story-image-fullscreen-btn');
    expect(expandButtons).toHaveLength(2);

    // Open plate 1 full-screen and step to plate 2.
    await fireEvent.press(expandButtons[0]!);
    expect(getByTestId('story-exhibit-lightbox')).toBeTruthy();
    expect(getByText('EXHIBIT · 1 OF 2')).toBeTruthy();

    await fireEvent.press(getByTestId('exhibit-lightbox-next'));
    expect(getByText('EXHIBIT · 2 OF 2')).toBeTruthy();

    // Zoom in and close cleanly.
    await fireEvent.press(getByTestId('exhibit-lightbox-zoom-in'));
    expect(getByText('175% · Reset')).toBeTruthy();
    await fireEvent.press(getByTestId('exhibit-fullscreen-close'));
    expect(queryByTestId('story-exhibit-lightbox')).toBeNull();
  });
});
