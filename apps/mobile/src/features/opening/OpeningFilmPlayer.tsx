/**
 * Native full-bleed 9:16 Opening film player over `expo-video`.
 *
 * Plays the bundled documentary opening (`assets/media/opening-film.mp4`) with sound on by
 * default (`muted = false`) and a 1-tap mute toggle (`Sound on` / `Sound off`),
 * `audioMixingMode = 'mixWithOthers'`, instant poster backdrop, clean Play/Pause/Replay/Skip
 * controls, and a dignified arrival handoff (`Near me` + `Enter BlackStory` + `Explore scenes`)
 * when playback finishes.
 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEventListener } from 'expo';
import { Image as ExpoImage } from 'expo-image';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  CHROME_MAX_FONT_SCALE,
  MIN_TOUCH_TARGET,
  Text,
  brandCore,
  radius,
  space,
  themeColors,
  useReduceMotion,
} from '@/ui';
import {
  triggerLightImpact,
  triggerSelectionHaptic,
  triggerSuccessHaptic,
  triggerWarningHaptic,
} from '@/lib/haptics';
import { locateNearMe } from '@/lib/spatial';
import { OPENING_SKIP_LABEL } from './opening-scenes';

const OPENING_FILM_SOURCE = require('../../../assets/media/opening-film.mp4');
const OPENING_POSTER_SOURCE = require('../../../assets/media/opening-poster.jpg');

const INK = themeColors.dark;

function applyPlayerMuted(video: VideoPlayer, nextMuted: boolean): void {
  video.muted = nextMuted;
}

export type OpeningFilmPlayerProps = {
  readonly onSkip: () => void;
  readonly onSwitchToScenes: () => void;
  readonly onOpenNearbyArchive: () => void;
  readonly onFinished?: () => void;
  readonly onPlaybackError: () => void;
};

export function OpeningFilmPlayer({
  onSkip,
  onSwitchToScenes,
  onOpenNearbyArchive,
  onFinished,
  onPlaybackError,
}: OpeningFilmPlayerProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [playing, setPlaying] = useState(true);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [arrivalOpacity] = useState(() => new Animated.Value(0));
  const [arrivalRise] = useState(() => new Animated.Value(16));

  useEffect(() => {
    if (!ended) {
      arrivalOpacity.setValue(0);
      arrivalRise.setValue(reduceMotion ? 0 : 16);
      return;
    }
    if (reduceMotion) {
      arrivalOpacity.setValue(1);
      arrivalRise.setValue(0);
      return;
    }
    const anim = Animated.parallel([
      Animated.timing(arrivalOpacity, {
        toValue: 1,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(arrivalRise, {
        toValue: 0,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [arrivalOpacity, arrivalRise, ended, reduceMotion]);

  const player = useVideoPlayer(OPENING_FILM_SOURCE, (video) => {
    video.muted = false;
    video.loop = false;
    video.audioMixingMode = 'mixWithOthers';
    video.play();
  });

  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') {
      onPlaybackError();
    }
  });

  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    setPlaying(isPlaying);
  });

  useEventListener(player, 'playToEnd', () => {
    setPlaying(false);
    setEnded(true);
    onFinished?.();
  });

  function handleTogglePlay() {
    triggerSelectionHaptic();
    if (ended) {
      setEnded(false);
      player.replay();
      setPlaying(true);
      return;
    }
    if (playing) {
      player.pause();
      setPlaying(false);
    } else {
      player.play();
      setPlaying(true);
    }
  }

  function handleReplay() {
    triggerSelectionHaptic();
    setEnded(false);
    setLocationError(null);
    player.replay();
    setPlaying(true);
  }

  function handleToggleMute() {
    triggerSelectionHaptic();
    const next = !muted;
    setMuted(next);
    applyPlayerMuted(player, next);
  }

  async function handleNearMe() {
    triggerLightImpact();
    setLocating(true);
    setLocationError(null);
    const outcome = await locateNearMe();
    setLocating(false);
    if (outcome.kind === 'ok') {
      triggerSuccessHaptic();
      onOpenNearbyArchive();
      return;
    }
    triggerWarningHaptic();
    setLocationError(outcome.message);
  }

  return (
    <View
      style={[styles.root, { backgroundColor: brandCore.ebonyInk }]}
      testID="opening-film-player"
    >
      {/* Static poster sits directly underneath so first frame never flashes blank */}
      <ExpoImage
        source={OPENING_POSTER_SOURCE}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
        accessible={false}
      />

      <VideoView
        player={player}
        nativeControls={false}
        contentFit="cover"
        allowsPictureInPicture={false}
        accessibilityLabel="BlackStory opening film: History, His story, Her story, Their story, Your story, BlackStory"
        style={StyleSheet.absoluteFill}
        testID="opening-video-view"
      />

      {/* Minimal top chrome: Read scenes switch + always-visible Skip */}
      <View
        style={[styles.topBar, { paddingTop: insets.top + space['2'] }]}
        pointerEvents="box-none"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Read scenes"
          accessibilityHint="Switches from the film to the six swipeable scenes and town lookup"
          onPress={() => {
            triggerSelectionHaptic();
            player.pause();
            onSwitchToScenes();
          }}
          testID="opening-switch-scenes"
          style={({ pressed }) => [
            styles.chromePill,
            {
              backgroundColor: pressed ? INK.surfaceRaised : INK.surface,
              borderColor: INK.border,
            },
          ]}
        >
          <Ionicons
            name="book-outline"
            size={15}
            color={INK.ink}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
          <Text
            variant="caption"
            maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
            style={{ color: INK.ink }}
          >
            Read scenes
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={OPENING_SKIP_LABEL}
          onPress={() => {
            triggerLightImpact();
            player.pause();
            onSkip();
          }}
          testID="opening-skip"
          style={({ pressed }) => [
            styles.chromePill,
            {
              backgroundColor: pressed ? INK.surfaceRaised : INK.surface,
              borderColor: INK.border,
            },
          ]}
        >
          <Text
            variant="caption"
            maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
            style={{ color: INK.ink }}
          >
            Skip
          </Text>
        </Pressable>
      </View>

      {/* Bottom dock: calm playback controls while playing, primary handoff on arrival */}
      <View
        style={[
          styles.bottomDock,
          {
            paddingBottom: Math.max(insets.bottom, space['3']) + space['2'],
          },
        ]}
        pointerEvents="box-none"
      >
        {ended ? (
          <Animated.View
            style={[
              styles.arrivalCard,
              {
                backgroundColor: INK.surface,
                borderColor: INK.border,
                opacity: arrivalOpacity,
                transform: [{ translateY: arrivalRise }],
              },
            ]}
            testID="opening-film-arrival"
          >
            <View style={styles.arrivalActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={locating ? 'Finding your location' : 'Near me'}
                accessibilityHint="Finds documented history near your location on this device only"
                disabled={locating}
                onPress={() => void handleNearMe()}
                testID="opening-film-near-me"
                style={({ pressed }) => [
                  styles.primaryBtn,
                  {
                    backgroundColor: pressed ? brandCore.mahogany : brandCore.copperPin,
                  },
                ]}
              >
                {locating ? (
                  <ActivityIndicator size="small" color={brandCore.ebonyInk} />
                ) : (
                  <Ionicons
                    name="locate"
                    size={18}
                    color={brandCore.ebonyInk}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  />
                )}
                <Text variant="bodyEmphasis" style={{ color: brandCore.ebonyInk }}>
                  {locating ? 'Locating...' : 'Near me'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Enter BlackStory"
                onPress={() => {
                  triggerLightImpact();
                  onSkip();
                }}
                testID="opening-film-enter"
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  {
                    backgroundColor: pressed ? INK.surfaceRaised : brandCore.ebonyInk,
                    borderColor: INK.borderControl,
                  },
                ]}
              >
                <Text variant="bodySmall" style={{ color: INK.ink }}>
                  Enter BlackStory
                </Text>
              </Pressable>
            </View>

            {locationError ? (
              <Text
                variant="caption"
                accessibilityRole="alert"
                style={{ color: INK.inkMuted }}
                testID="opening-film-location-error"
              >
                {locationError}
              </Text>
            ) : null}

            <View style={styles.arrivalFooter}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Replay opening film"
                onPress={handleReplay}
                testID="opening-film-replay"
                style={styles.textLinkBtn}
              >
                <Ionicons
                  name="refresh"
                  size={15}
                  color={INK.inkMuted}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                />
                <Text variant="caption" style={{ color: INK.inkMuted }}>
                  Replay film
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Explore interactive scenes"
                onPress={() => {
                  triggerSelectionHaptic();
                  onSwitchToScenes();
                }}
                style={styles.textLinkBtn}
              >
                <Text variant="caption" style={{ color: INK.accent }}>
                  Explore scenes
                </Text>
              </Pressable>
            </View>
          </Animated.View>
        ) : (
          <View style={styles.controlsRow}>
            <View style={styles.controlsGroup}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={playing ? 'Pause opening film' : 'Play opening film'}
                onPress={handleTogglePlay}
                testID="opening-film-play-pause"
                style={({ pressed }) => [
                  styles.iconControl,
                  {
                    backgroundColor: pressed ? INK.surfaceRaised : INK.surface,
                    borderColor: INK.border,
                  },
                ]}
              >
                <Ionicons
                  name={playing ? 'pause' : 'play'}
                  size={18}
                  color={INK.ink}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={muted ? 'Unmute opening film' : 'Mute opening film'}
                onPress={handleToggleMute}
                testID="opening-film-mute"
                style={({ pressed }) => [
                  styles.chromePill,
                  {
                    backgroundColor: pressed ? INK.surfaceRaised : INK.surface,
                    borderColor: muted ? INK.border : INK.accent,
                  },
                ]}
              >
                <Ionicons
                  name={muted ? 'volume-mute-outline' : 'volume-medium-outline'}
                  size={16}
                  color={muted ? INK.ink : INK.accent}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                />
                <Text
                  variant="caption"
                  maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                  style={{ color: muted ? INK.ink : INK.accent }}
                >
                  {muted ? 'Sound off' : 'Sound on'}
                </Text>
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Near me"
              accessibilityHint="Finds documented history near your location"
              disabled={locating}
              onPress={() => void handleNearMe()}
              testID="opening-film-quick-near-me"
              style={({ pressed }) => [
                styles.quickNearPill,
                {
                  backgroundColor: pressed ? brandCore.mahogany : brandCore.copperPin,
                },
              ]}
            >
              <Ionicons
                name="locate"
                size={16}
                color={brandCore.ebonyInk}
                accessibilityElementsHidden
                importantForAccessibility="no"
              />
              <Text
                variant="caption"
                maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                style={{ color: brandCore.ebonyInk }}
              >
                Near me
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space['4'],
    gap: space['2'],
  },
  chromePill: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  bottomDock: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: space['4'],
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  controlsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  iconControl: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickNearPill: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['4'],
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  arrivalCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    padding: space['3'],
    gap: space['3'],
  },
  arrivalActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space['2'],
  },
  primaryBtn: {
    flex: 1,
    minWidth: 132,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['2'],
    paddingHorizontal: space['3'],
  },
  secondaryBtn: {
    flex: 1,
    minWidth: 132,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space['3'],
  },
  arrivalFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textLinkBtn: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
    paddingHorizontal: space['1'],
  },
});
