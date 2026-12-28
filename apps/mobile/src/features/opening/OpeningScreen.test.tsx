import { Animated, Platform, StyleSheet } from 'react-native';
import * as Location from 'expo-location';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import * as dataClient from '@/features/entity/dataClient';
import { normalizeEntity } from '@/features/entity/normalize';
import { fullEntityFixture } from '@/features/entity/testFixtures';
import { getSpatialState, resetSpatialState } from '@/lib/spatial';
import { themeColors } from '@/ui/tokens';
import * as reduceMotionModule from '@/ui/useReduceMotion';
import { OpeningFilmPlayer } from './OpeningFilmPlayer';
import { isOpeningEligible, openingKeyboardAvoidingBehavior, OpeningScreen } from './OpeningScreen';

const mockExpoListeners: Record<string, ((payload?: unknown) => void)[]> = {};
jest.mock('expo', () => {
  const actual = jest.requireActual('expo');
  return {
    ...actual,
    useEventListener: (_player: unknown, eventName: string, cb: (payload?: unknown) => void) => {
      (mockExpoListeners[eventName] ??= []).push(cb);
    },
  };
});
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('@/features/entity/dataClient', () => ({
  createRuntimeEntityDataDeps: jest.fn(() => new Promise(() => {})),
}));

const noop = () => {};

describe('OpeningScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetSpatialState();
    jest.clearAllMocks();
    for (const key of Object.keys(mockExpoListeners)) {
      delete mockExpoListeners[key];
    }
    jest
      .mocked(dataClient.createRuntimeEntityDataDeps)
      .mockImplementation(() => new Promise(() => {}));
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('opens on the native documentary opening film by default, with Skip and Read scenes switch', async () => {
    const onDone = jest.fn();
    const { getByLabelText, getByTestId, getByText, queryByTestId } = await render(
      <OpeningScreen onDone={onDone} onOpenRecord={noop} onOpenRoute={noop} />,
    );
    expect(getByTestId('opening-film-player')).toBeTruthy();
    expect(getByTestId('opening-video-view')).toBeTruthy();
    expect(queryByTestId('opening-architecture-plate')).toBeNull();
    expect(getByText('Read scenes')).toBeTruthy();
    const soundLabelStyle = StyleSheet.flatten(getByText('Sound on').props.style);
    expect(soundLabelStyle.color).toBe(themeColors.dark.accent);

    await fireEvent.press(getByTestId('opening-film-play-pause'));
    await fireEvent.press(getByTestId('opening-film-mute'));
    expect(getByText('Sound off')).toBeTruthy();

    await fireEvent.press(getByTestId('opening-switch-scenes'));
    expect(getByLabelText('Scene 1 of 6: History')).toBeTruthy();
    expect(getByTestId('opening-watch-film')).toBeTruthy();

    await fireEvent.press(getByLabelText('Skip to the archive'));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('honors useReduceMotion() on OpeningFilmPlayer arrival card without scheduling Animated.parallel', async () => {
    jest.spyOn(reduceMotionModule, 'useReduceMotion').mockReturnValue(true);
    const parallelSpy = jest.spyOn(Animated, 'parallel');

    const { getByTestId } = await render(
      <OpeningFilmPlayer
        onSkip={noop}
        onSwitchToScenes={noop}
        onOpenNearbyArchive={noop}
        onPlaybackError={noop}
      />,
    );

    await act(async () => {
      for (const cb of mockExpoListeners.playToEnd ?? []) cb();
    });

    expect(getByTestId('opening-film-arrival')).toBeTruthy();
    expect(parallelSpy).not.toHaveBeenCalled();
  });

  it('opens on History with Skip on screen, its position in words, and no static Blender diagram in interactive scenes mode', async () => {
    const onDone = jest.fn();
    const { getByLabelText, getByTestId, getByText, queryByTestId } = await render(
      <OpeningScreen initialMode="scenes" onDone={onDone} onOpenRecord={noop} onOpenRoute={noop} />,
    );
    expect(getByLabelText('Scene 1 of 6: History')).toBeTruthy();
    expect(
      getByText('History is the story that got told, so keep going and watch the word change.'),
    ).toBeTruthy();
    expect(queryByTestId('opening-architecture-plate')).toBeNull();
    expect(getByTestId('opening-watch-film')).toBeTruthy();
    await fireEvent.press(getByLabelText('Skip to the archive'));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('names where Next goes', async () => {
    const { getByLabelText } = await render(
      <OpeningScreen initialMode="scenes" onDone={noop} onOpenRecord={noop} onOpenRoute={noop} />,
    );
    expect(getByLabelText('Next: His story')).toBeTruthy();
  });

  it('steps through Back, Next, step counter, and Enter the archive across all six scenes', async () => {
    const onDone = jest.fn();
    const onReachedEnd = jest.fn();
    const { getByLabelText, getByTestId, getByText, queryByTestId } = await render(
      <OpeningScreen
        initialMode="scenes"
        onDone={onDone}
        onOpenRecord={noop}
        onOpenRoute={noop}
        onReachedEnd={onReachedEnd}
      />,
    );

    expect(queryByTestId('opening-back')).toBeNull();
    expect(getByText('1 / 6')).toBeTruthy();

    await fireEvent.press(getByTestId('opening-next'));
    expect(getByLabelText('Scene 2 of 6: His story')).toBeTruthy();
    expect(getByText('2 / 6')).toBeTruthy();
    expect(getByText('First stop · Tallahassee, Florida')).toBeTruthy();
    expect(getByLabelText('Back to History')).toBeTruthy();

    await fireEvent.press(getByTestId('opening-back'));
    expect(getByLabelText('Scene 1 of 6: History')).toBeTruthy();
    expect(getByText('1 / 6')).toBeTruthy();
    expect(queryByTestId('opening-back')).toBeNull();

    for (let step = 0; step < 5; step += 1) {
      await fireEvent.press(getByTestId('opening-next'));
    }

    expect(getByLabelText('Scene 6 of 6: BlackStory')).toBeTruthy();
    expect(getByText('6 / 6')).toBeTruthy();
    expect(queryByTestId('opening-next')).toBeNull();
    expect(onReachedEnd).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('opening-enter'));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('triggers a town lookup when tapping a quick-try place chip on Scene 4', async () => {
    const readJson = jest.fn(async () => ({
      kind: 'ok' as const,
      data: {
        results: [{ id: 'ent-hayti', displayName: 'Hayti Heritage Center' }],
      },
    }));
    jest.mocked(dataClient.createRuntimeEntityDataDeps).mockResolvedValue({
      transport: { readJson },
    } as unknown as dataClient.EntityDataDeps);

    const onOpenRecord = jest.fn();
    const { getByTestId, getByText } = await render(
      <OpeningScreen
        initialMode="scenes"
        onDone={noop}
        onOpenRecord={onOpenRecord}
        onOpenRoute={noop}
      />,
    );

    for (let step = 0; step < 3; step += 1) {
      await fireEvent.press(getByTestId('opening-next'));
    }

    await fireEvent.press(getByTestId('opening-try-town-durham'));
    expect(getByTestId('opening-town-input').props.value).toBe('Durham');
    expect(readJson).toHaveBeenCalledTimes(1);
    expect(readJson).toHaveBeenCalledWith('/v1/search?q=Durham&pageSize=3');

    const recordLink = getByText('Hayti Heritage Center');
    await fireEvent.press(recordLink);
    expect(onOpenRecord).toHaveBeenCalledWith('ent-hayti');
  });

  it('offers 1-tap Use my location on Scene 4 and opens / with an in-memory anchor on grant', async () => {
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValueOnce({
      status: Location.PermissionStatus.GRANTED,
      granted: true,
      canAskAgain: true,
      expires: 'never',
    });
    jest.mocked(Location.getLastKnownPositionAsync).mockResolvedValueOnce({
      coords: {
        latitude: 35.994,
        longitude: -78.8986,
        altitude: null,
        accuracy: 25,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    });
    jest.mocked(Location.reverseGeocodeAsync).mockResolvedValueOnce([
      {
        city: 'Durham',
        region: 'NC',
        country: 'US',
        isoCountryCode: 'US',
        district: null,
        name: null,
        postalCode: '27701',
        street: null,
        streetNumber: null,
        subregion: null,
        timezone: null,
        formattedAddress: null,
      },
    ]);

    const onOpenRoute = jest.fn();
    const { getByTestId } = await render(
      <OpeningScreen
        initialMode="scenes"
        onDone={noop}
        onOpenRecord={noop}
        onOpenRoute={onOpenRoute}
      />,
    );

    for (let step = 0; step < 3; step += 1) {
      await fireEvent.press(getByTestId('opening-next'));
    }

    await fireEvent.press(getByTestId('opening-use-location'));
    await waitFor(() => expect(onOpenRoute).toHaveBeenCalledWith('/'));
    expect(getSpatialState().anchor?.label).toBe('Durham, NC');
  });

  it('shows inline fallback message on Scene 4 when location permission is denied', async () => {
    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValueOnce({
      status: Location.PermissionStatus.DENIED,
      granted: false,
      canAskAgain: false,
      expires: 'never',
    });

    const onOpenRoute = jest.fn();
    const { getByTestId } = await render(
      <OpeningScreen
        initialMode="scenes"
        onDone={noop}
        onOpenRecord={noop}
        onOpenRoute={onOpenRoute}
      />,
    );

    for (let step = 0; step < 3; step += 1) {
      await fireEvent.press(getByTestId('opening-next'));
    }

    await fireEvent.press(getByTestId('opening-use-location'));
    await waitFor(() => expect(getByTestId('opening-location-feedback')).toBeTruthy());
    expect(onOpenRoute).not.toHaveBeenCalled();
  });

  it('includes the Explore and Inventions & Models destination rows on Scene 6', async () => {
    const onOpenRoute = jest.fn();
    const { getByTestId, getByText } = await render(
      <OpeningScreen
        initialMode="scenes"
        onDone={noop}
        onOpenRecord={noop}
        onOpenRoute={onOpenRoute}
      />,
    );

    for (let step = 0; step < 5; step += 1) {
      await fireEvent.press(getByTestId('opening-next'));
    }

    expect(getByText('Every record: on the map, in a list or along time.')).toBeTruthy();
    await fireEvent.press(getByText('Explore'));
    expect(onOpenRoute).toHaveBeenCalledWith('/');

    expect(
      getByText('Interactive patent models and spatial plates built from primary filings.'),
    ).toBeTruthy();
    await fireEvent.press(getByText('Inventions & Models'));
    expect(onOpenRoute).toHaveBeenCalledWith('/exhibits');
  });

  it('settles the decade counter immediately without scheduling timers when Reduce Motion is enabled', async () => {
    jest.spyOn(reduceMotionModule, 'useReduceMotion').mockReturnValue(true);
    const setIntervalSpy = jest.spyOn(global, 'setInterval');

    const { getByText } = await render(
      <OpeningScreen onDone={noop} onOpenRecord={noop} onOpenRoute={noop} />,
    );

    expect(getByText('1619 to 2026')).toBeTruthy();
    expect(setIntervalSpy).not.toHaveBeenCalled();
  });

  it('counts smoothly by decades from 1619 to 2026 when motion is allowed', async () => {
    jest.spyOn(reduceMotionModule, 'useReduceMotion').mockReturnValue(false);

    const { getByText } = await render(
      <OpeningScreen initialMode="scenes" onDone={noop} onOpenRecord={noop} onOpenRoute={noop} />,
    );

    expect(getByText('1619')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(60);
    });
    expect(getByText('1629')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(2500);
    });
    expect(getByText('1619 to 2026')).toBeTruthy();
  });

  it('reads each heading whole, with one italic word inside it', async () => {
    const { getByLabelText } = await render(
      <OpeningScreen initialMode="scenes" onDone={noop} onOpenRecord={noop} onOpenRoute={noop} />,
    );
    for (const heading of ['His story', 'Her story', 'Your story', 'Their story']) {
      expect(getByLabelText(heading, { includeHiddenElements: true })).toBeTruthy();
    }
  });

  it('uses height keyboard avoidance on Android and defers to ScrollView insets on iOS', async () => {
    expect(openingKeyboardAvoidingBehavior('android')).toBe('height');
    expect(openingKeyboardAvoidingBehavior('ios')).toBeUndefined();

    const originalOS = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
    try {
      const { getByTestId } = await render(
        <OpeningScreen initialMode="scenes" onDone={noop} onOpenRecord={noop} onOpenRoute={noop} />,
      );
      expect(getByTestId('opening-keyboard-avoiding')).toBeTruthy();
      expect(getByTestId('opening-pager')).toBeTruthy();
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOS });
    }
  });
});

describe('isOpeningEligible', () => {
  const place = normalizeEntity(fullEntityFixture('place'))!;
  const { sensitivity: _s, sensitivityClass: _c, ...plain } = place;

  it('refuses a harm-adjacent record, a person and a record with no photograph', () => {
    expect(isOpeningEligible(place)).toBe(false);
    expect(isOpeningEligible({ ...plain, kind: 'person' })).toBe(false);
    const { primaryImage: _image, ...bare } = plain;
    expect(isOpeningEligible(bare)).toBe(false);
  });

  it('accepts a photographed place that is not thinly evidenced', () => {
    expect(isOpeningEligible(plain)).toBe(true);
  });
});
