/**
 * StoryCompactRow — archival cover plate inside compact ExhibitFrame when front-safe, resized
 * Wikimedia Commons thumbnails with fallback, dignified typographic year plate with zero imagery
 * when not front-safe, and light impact haptic on press.
 */
import * as Haptics from 'expo-haptics';
import { act, fireEvent, render } from '@testing-library/react-native';
import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';

import { StoryCompactRow } from './StoryCompactRow';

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

const HOLC_COMMONS =
  'https://upload.wikimedia.org/wikipedia/commons/3/3c/HOLC_1937_redlining_map.jpg';

const BUYING_A_HOME: StoryListItemV1 = {
  slug: 'buying-a-home',
  title: 'Buying a Home',
  summary: 'How 1937 federal appraisal maps shaped lending and neighborhood wealth.',
  format: 'chapter',
  eraLabel: '1934–2024',
  placeLabel: 'United States',
  publishedAt: '2026-08-15',
  webPath: '/stories/buying-a-home',
  heroImage: {
    url: HOLC_COMMONS,
    alt: '1937 HOLC residential security map',
    credit: 'Mapping Inequality, University of Richmond',
  },
};

const GAP_STORY: StoryListItemV1 = {
  slug: 'the-gap-that-never-closed',
  title: 'The Gap That Never Closed',
  summary: 'Tracing the destruction of Greenwood and the persistence of the racial wealth gap.',
  format: 'chapter',
  eraLabel: '1921–2024',
  placeLabel: 'Tulsa, Oklahoma',
  publishedAt: '2026-09-01',
  webPath: '/stories/the-gap-that-never-closed',
  heroImage: {
    url: 'https://images.blackstory.app/greenwood-burning.jpg',
    alt: 'Postcard of Greenwood burning',
    credit: 'Tulsa Historical Society',
  },
};

describe('StoryCompactRow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockExpoImageProps.length = 0;
  });

  it('renders a framed full-color archival cover with Commons thumbnail and visible credit', async () => {
    const onPress = jest.fn();
    const { getByTestId, getByText, queryByTestId } = await render(
      <StoryCompactRow story={BUYING_A_HOME} onPress={onPress} />,
    );

    expect(getByTestId('story-cover-frame-buying-a-home')).toBeTruthy();
    expect(getByTestId('exhibit-crop-marks', { includeHiddenElements: true })).toBeTruthy();
    expect(getByTestId('expo-image')).toBeTruthy();
    expect(mockExpoImageProps[0]?.source).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3c/HOLC_1937_redlining_map.jpg/500px-HOLC_1937_redlining_map.jpg',
    );
    expect(getByText('Mapping Inequality, University of Richmond')).toBeTruthy();
    expect(getByText('Buying a Home')).toBeTruthy();
    expect(getByText('1934 to 2024')).toBeTruthy();
    expect(getByText('United States')).toBeTruthy();
    expect(getByText('Read chapter')).toBeTruthy();
    expect(
      queryByTestId('story-year-plate-buying-a-home', { includeHiddenElements: true }),
    ).toBeNull();

    fireEvent.press(getByTestId('story-card-buying-a-home'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
  });

  it('falls back from thumbnail to original URL and then fallback plate on repeated errors', async () => {
    const { getByTestId } = await render(
      <StoryCompactRow story={BUYING_A_HOME} onPress={jest.fn()} />,
    );

    await act(async () => {
      (mockExpoImageProps[mockExpoImageProps.length - 1]?.onError as () => void)();
    });
    expect(mockExpoImageProps[mockExpoImageProps.length - 1]?.source).toBe(HOLC_COMMONS);

    await act(async () => {
      (mockExpoImageProps[mockExpoImageProps.length - 1]?.onError as () => void)();
    });
    expect(getByTestId('image-fallback')).toBeTruthy();
  });

  it('renders a typographic archival year plate with zero imagery for harm-adjacent stories', async () => {
    const onPress = jest.fn();
    const { getByTestId, getByText, queryByTestId } = await render(
      <StoryCompactRow story={GAP_STORY} onPress={onPress} />,
    );

    expect(queryByTestId('story-cover-frame-the-gap-that-never-closed')).toBeNull();
    expect(queryByTestId('expo-image')).toBeNull();
    expect(
      getByTestId('story-year-plate-the-gap-that-never-closed', { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(getByText('1921', { includeHiddenElements: true })).toBeTruthy();
    expect(getByText('The Gap That Never Closed')).toBeTruthy();
    expect(getByText('1921 to 2024')).toBeTruthy();
    expect(getByText('Tulsa, Oklahoma')).toBeTruthy();

    fireEvent.press(getByTestId('story-card-the-gap-that-never-closed'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
  });
});
