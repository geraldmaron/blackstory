/**
 * FeaturedStoryCard — flat-matte editorial plate with compact horizontal cover frame when
 * front-safe, resized Wikimedia Commons thumbnails with original-URL fallback, dignified text-led
 * broadsheet plate with copper accent bar otherwise, light impact haptic on press, and Dynamic
 * Type scaling.
 */
import * as Haptics from 'expo-haptics';
import { act, cleanup, fireEvent, render } from '@testing-library/react-native';
import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';

import { resetTestWindowSize, setTestWindowSize } from '@/ui/layout/testing';
import { FeaturedStoryCard } from './FeaturedStoryCard';

const mockExpoImageProps: Record<string, unknown>[] = [];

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

const COMMONS_ORIGINAL =
  'https://upload.wikimedia.org/wikipedia/commons/a/ab/Constitution_of_the_United_States.jpg';

const COVER_SAFE_STORY: StoryListItemV1 = {
  slug: 'the-count',
  title: 'The Count',
  summary: 'How census tallies shaped political power and federal funding across decades.',
  format: 'chapter',
  eraLabel: '1790–2020',
  placeLabel: 'United States',
  publishedAt: '2026-08-01',
  webPath: '/stories/the-count',
  heroImage: {
    url: COMMONS_ORIGINAL,
    alt: 'First page of the U.S. Constitution',
    credit: 'National Archives and Records Administration',
    width: 3000,
    height: 2000,
  },
};

const HARM_ADJACENT_STORY: StoryListItemV1 = {
  slug: 'the-gap-that-never-closed',
  title: 'The Gap That Never Closed',
  summary: 'Tracing the long arc of wealth and property after emancipation.',
  format: 'chapter',
  eraLabel: '1865–2024',
  placeLabel: 'Tulsa, Oklahoma',
  publishedAt: '2026-09-01',
  webPath: '/stories/the-gap-that-never-closed',
  heroImage: {
    url: 'https://images.blackstory.app/greenwood-burning.jpg',
    alt: 'Greenwood burning',
    credit: 'Tulsa Historical Society',
  },
};

const TEXT_ONLY_STORY: StoryListItemV1 = {
  slug: 'nolan-wells',
  title: 'Nolan Wells',
  summary: 'An archival chapter led by primary records and testimony.',
  format: 'chapter',
  eraLabel: '1910–1965',
  placeLabel: 'Mississippi',
  publishedAt: '2026-10-01',
  webPath: '/stories/nolan-wells',
};

describe('FeaturedStoryCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockExpoImageProps.length = 0;
  });

  afterEach(() => {
    cleanup();
    resetTestWindowSize();
  });

  it('renders a compact horizontal cover frame with resized Commons thumbnail and no multi-line credit dump', async () => {
    const onPress = jest.fn();
    const { getByTestId, getByText, queryByTestId, queryByText } = await render(
      <FeaturedStoryCard story={COVER_SAFE_STORY} onPress={onPress} />,
    );

    expect(getByTestId('featured-story-cover-frame')).toBeTruthy();
    expect(getByTestId('expo-image')).toBeTruthy();
    expect(mockExpoImageProps[0]?.source).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Constitution_of_the_United_States.jpg/960px-Constitution_of_the_United_States.jpg',
    );
    expect(queryByTestId('exhibit-crop-marks', { includeHiddenElements: true })).toBeNull();
    expect(queryByText('National Archives and Records Administration')).toBeNull();
    expect(queryByTestId('featured-story-accent-bar', { includeHiddenElements: true })).toBeNull();

    expect(getByTestId('featured-story-title')).toBeTruthy();
    expect(getByTestId('featured-story-meta')).toBeTruthy();
    expect(getByText('1790 to 2020')).toBeTruthy();
    expect(getByText('United States')).toBeTruthy();
    expect(getByText('Read chapter')).toBeTruthy();

    fireEvent.press(getByTestId('featured-story-card'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
  });

  it('falls back from resized Wikimedia thumbnail to original URL and then fallback plate', async () => {
    const { getByTestId, queryByTestId } = await render(
      <FeaturedStoryCard story={COVER_SAFE_STORY} onPress={jest.fn()} />,
    );

    const firstOnError = mockExpoImageProps[mockExpoImageProps.length - 1]?.onError as () => void;
    await act(async () => {
      firstOnError();
    });

    expect(mockExpoImageProps[mockExpoImageProps.length - 1]?.source).toBe(COMMONS_ORIGINAL);
    expect(queryByTestId('image-fallback')).toBeNull();

    const secondOnError = mockExpoImageProps[mockExpoImageProps.length - 1]?.onError as () => void;
    await act(async () => {
      secondOnError();
    });

    expect(getByTestId('image-fallback')).toBeTruthy();
  });

  it('never renders harm-adjacent covers and uses the broadsheet text plate instead', async () => {
    const onPress = jest.fn();
    const { getByTestId, getByText, queryByTestId } = await render(
      <FeaturedStoryCard story={HARM_ADJACENT_STORY} onPress={onPress} />,
    );

    expect(queryByTestId('featured-story-cover-frame')).toBeNull();
    expect(queryByTestId('expo-image')).toBeNull();
    expect(getByTestId('featured-story-text-plate')).toBeTruthy();
    expect(getByTestId('featured-story-accent-bar', { includeHiddenElements: true })).toBeTruthy();
    expect(getByText('Featured chapter')).toBeTruthy();
    expect(getByText('1865 to 2024')).toBeTruthy();
    expect(getByText('Tulsa, Oklahoma')).toBeTruthy();
    expect(getByTestId('featured-story-title')).toBeTruthy();

    fireEvent.press(getByTestId('featured-story-card'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
  });

  it('expands summary line clamp under large Dynamic Type font scales', async () => {
    setTestWindowSize({ width: 390, height: 844, fontScale: 2.2 });

    const { getByTestId } = await render(
      <FeaturedStoryCard story={TEXT_ONLY_STORY} onPress={jest.fn()} />,
    );
    expect(getByTestId('featured-story-summary').props.numberOfLines).toBeGreaterThan(2);
  });
});
