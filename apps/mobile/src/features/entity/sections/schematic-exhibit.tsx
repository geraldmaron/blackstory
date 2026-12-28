import { useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { SchematicExhibitSpec } from '@repo/public-contracts/schematic-exhibits';
import {
  Button,
  Chip,
  ExhibitFrame,
  Image,
  MIN_TOUCH_TARGET,
  Receipt,
  Segmented,
  Text,
  nightStage,
  radius,
  space,
  useReduceMotion,
  useThemeColors,
} from '@/ui';
import {
  remoteExhibitStillUri,
  remoteExhibitVideoUri,
} from '@/features/exhibits/remote-exhibit-media';
import { CitationLink } from '../CitationLink';
import { EntityEditionPanel } from '../EntityEditionPanel';

const EXHIBIT_ASSETS: Record<
  string,
  {
    readonly stills: Readonly<Record<string, number>>;
    readonly video?: number;
  }
> = {
  'traffic-signal': {
    stills: {
      flow: require('../../../../assets/exhibits/traffic-signal/flow.webp'),
      clearance: require('../../../../assets/exhibits/traffic-signal/clearance.webp'),
      reverse: require('../../../../assets/exhibits/traffic-signal/reverse.webp'),
    },
    video: require('../../../../assets/exhibits/traffic-signal/traffic-signal.mp4'),
  },
  'hayti-corridor': {
    stills: {
      district: require('../../../../assets/exhibits/hayti-corridor/district.webp'),
      corridor: require('../../../../assets/exhibits/hayti-corridor/corridor.webp'),
      remnant: require('../../../../assets/exhibits/hayti-corridor/remnant.webp'),
    },
  },
};

export type SchematicStepSlide = {
  readonly id: string;
  readonly title: string;
  readonly caption: string;
  readonly source: number | { readonly uri: string };
};

/**
 * Horizontal snap-paging plate scrubber for multi-step Blender orthographic exhibits.
 * Renders all step plates inside the horizontal strip so readers can swipe or tap
 * step pills without a three-screen vertical stack.
 */
export function SchematicStepDeck({
  exhibitTitle,
  steps,
  reducedMotion,
}: {
  readonly exhibitTitle: string;
  readonly steps: readonly SchematicStepSlide[];
  readonly reducedMotion: boolean;
}) {
  const theme = useThemeColors();
  const scrollRef = useRef<ScrollView>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  // Fractional image heights can leave iOS a fraction of a point short of the last caption line.
  const [deckWidth, setDeckWidth] = useState(0);
  const clampedIndex = Math.min(activeIndex, Math.max(steps.length - 1, 0));
  const activeStep = steps[clampedIndex];
  const stillRatio = deckWidth ? deckWidth / Math.round((deckWidth * 9) / 16) : 16 / 9;

  function handleLayout(event: LayoutChangeEvent) {
    const nextWidth = Math.floor(event.nativeEvent.layout.width);
    if (nextWidth > 0 && nextWidth !== deckWidth) {
      setDeckWidth(nextWidth);
    }
  }

  function selectStep(index: number) {
    const bounded = Math.max(0, Math.min(index, steps.length - 1));
    setActiveIndex(bounded);
    if (deckWidth > 0) {
      scrollRef.current?.scrollTo({
        x: bounded * deckWidth,
        y: 0,
        animated: !reducedMotion,
      });
    }
  }

  function handleMomentumScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (deckWidth <= 0) return;
    const offsetX = event.nativeEvent.contentOffset.x;
    const nextIndex = Math.max(0, Math.min(Math.round(offsetX / deckWidth), steps.length - 1));
    if (nextIndex !== clampedIndex) {
      setActiveIndex(nextIndex);
    }
  }

  return (
    <View style={styles.deck} onLayout={handleLayout}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillRow}
        accessibilityRole="radiogroup"
        accessibilityLabel={`${exhibitTitle} steps`}
      >
        {steps.map((step, index) => (
          <Chip
            key={step.id}
            label={`${index + 1} · ${step.title}`}
            selected={index === clampedIndex}
            role="radio"
            accessibilityLabel={`Step ${index + 1} of ${steps.length}: ${step.title}`}
            onPress={() => selectStep(index)}
          />
        ))}
      </ScrollView>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={deckWidth > 0 ? deckWidth : undefined}
        snapToAlignment="start"
        onMomentumScrollEnd={handleMomentumScrollEnd}
        testID="exhibit-steps-pager"
      >
        {steps.map((step, index) => (
          <View
            key={step.id}
            style={[styles.stepSlide, deckWidth > 0 ? { width: deckWidth } : undefined]}
          >
            <View style={styles.stepHeader}>
              <View style={styles.stepHeaderTop}>
                <Text variant="meta" colorRole="accent" style={styles.stepCounter}>
                  {`Plate ${index + 1} of ${steps.length}`}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${step.title} in full screen`}
                  testID={`exhibit-plate-fullscreen-btn-${step.id}`}
                  onPress={() => {
                    selectStep(index);
                    setFullscreenOpen(true);
                  }}
                  style={styles.expandHint}
                >
                  <Ionicons name="expand-outline" size={14} color={theme.accent} />
                  <Text variant="meta" colorRole="accent">
                    Full screen
                  </Text>
                </Pressable>
              </View>
              <Text variant="bodyEmphasis">
                {index + 1}. {step.title}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`View ${step.title} full screen`}
              testID={`exhibit-plate-pressable-${step.id}`}
              onPress={() => {
                selectStep(index);
                setFullscreenOpen(true);
              }}
            >
              <Image
                source={step.source}
                alt={step.title}
                aspectRatio={stillRatio}
                contentFit="contain"
                fallback={{ shape: 'book', kindLabel: 'Diagram' }}
              />
            </Pressable>
            <Text variant="bodySmall">{step.caption}</Text>
          </View>
        ))}
      </ScrollView>

      <View
        style={styles.progressTrack}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {steps.map((step, index) => (
          <View
            key={step.id}
            style={[
              styles.progressSegment,
              {
                backgroundColor: index === clampedIndex ? theme.accentGraphic : theme.border,
              },
            ]}
          />
        ))}
      </View>

      <View style={[styles.stepControls, { borderTopColor: theme.border }]}>
        <Button
          label="Previous"
          variant="ghost"
          density="compact"
          disabled={clampedIndex === 0}
          accessibilityLabel={`Previous step, ${exhibitTitle}`}
          onPress={() => selectStep(clampedIndex - 1)}
        />
        <Text variant="meta" colorRole="inkMuted" style={styles.stepPagerMeta}>
          {`${clampedIndex + 1} / ${steps.length}`}
        </Text>
        <Button
          label="Next"
          variant="ghost"
          density="compact"
          disabled={clampedIndex >= steps.length - 1}
          accessibilityLabel={`Next step, ${exhibitTitle}`}
          onPress={() => selectStep(clampedIndex + 1)}
        />
      </View>

      {activeStep ? (
        <Modal
          visible={fullscreenOpen}
          animationType={reducedMotion ? 'none' : 'fade'}
          presentationStyle="fullScreen"
          supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
          onRequestClose={() => setFullscreenOpen(false)}
          testID="exhibit-fullscreen-modal"
        >
          <SafeAreaView
            style={[
              styles.fullscreenRoot,
              {
                backgroundColor: nightStage.ink,
                paddingTop: space['3'],
                paddingBottom: space['3'],
              },
            ]}
          >
            <View style={[styles.fullscreenHeader, { borderBottomColor: nightStage.glassRim }]}>
              <View style={styles.fullscreenTitleWrap}>
                <Text variant="meta" style={{ color: nightStage.sand }}>
                  {`${exhibitTitle.toUpperCase()} · PLATE ${clampedIndex + 1} OF ${steps.length}`}
                </Text>
                <Text variant="title" style={{ color: nightStage.paper }} numberOfLines={1}>
                  {activeStep.title}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close full screen view"
                testID="exhibit-fullscreen-close"
                onPress={() => setFullscreenOpen(false)}
                style={[styles.fullscreenCloseBtn, { borderColor: nightStage.glassRim }]}
              >
                <Ionicons name="close" size={20} color={nightStage.paper} />
              </Pressable>
            </View>

            <View style={styles.fullscreenStage}>
              <Image
                source={activeStep.source}
                alt={activeStep.title}
                aspectRatio={16 / 9}
                contentFit="contain"
                fallback={{ shape: 'book', kindLabel: 'Diagram' }}
              />
            </View>

            <View style={[styles.fullscreenFooter, { borderTopColor: nightStage.glassRim }]}>
              <Text variant="bodySmall" style={{ color: nightStage.paperMuted }}>
                {activeStep.caption}
              </Text>
              {steps.length > 1 ? (
                <View style={styles.fullscreenNavRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Previous plate"
                    disabled={clampedIndex === 0}
                    onPress={() => selectStep(clampedIndex - 1)}
                    style={[
                      styles.fullscreenNavBtn,
                      {
                        borderColor: nightStage.glassRim,
                        opacity: clampedIndex === 0 ? 0.4 : 1,
                      },
                    ]}
                  >
                    <Ionicons name="chevron-back" size={16} color={nightStage.paper} />
                    <Text variant="caption" style={{ color: nightStage.paper }}>
                      Previous
                    </Text>
                  </Pressable>
                  <Text variant="meta" style={{ color: nightStage.sand }}>
                    {`${clampedIndex + 1} / ${steps.length}`}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Next plate"
                    disabled={clampedIndex >= steps.length - 1}
                    onPress={() => selectStep(clampedIndex + 1)}
                    style={[
                      styles.fullscreenNavBtn,
                      {
                        borderColor: nightStage.glassRim,
                        opacity: clampedIndex >= steps.length - 1 ? 0.4 : 1,
                      },
                    ]}
                  >
                    <Text variant="caption" style={{ color: nightStage.paper }}>
                      Next
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={nightStage.paper} />
                  </Pressable>
                </View>
              ) : null}
            </View>
          </SafeAreaView>
        </Modal>
      ) : null}
    </View>
  );
}

function SchematicFilm({
  source,
  accessibilityLabel,
  onFailure,
}: {
  readonly source: number | string;
  readonly accessibilityLabel: string;
  readonly onFailure: () => void;
}) {
  const theme = useThemeColors();
  const videoRef = useRef<VideoView>(null);
  const player = useVideoPlayer(source, (video) => {
    video.muted = true;
    video.loop = true;
    video.audioMixingMode = 'mixWithOthers';
    video.play();
  });
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') onFailure();
  });
  return (
    <View style={styles.filmWrap}>
      <VideoView
        ref={videoRef}
        player={player}
        nativeControls
        fullscreenOptions={{ enable: true }}
        contentFit="contain"
        {...(Platform.OS === 'android' ? { surfaceType: 'textureView' as const } : {})}
        accessibilityLabel={accessibilityLabel}
        style={styles.film}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${accessibilityLabel} in full screen`}
        testID="exhibit-video-fullscreen-btn"
        onPress={() => {
          void videoRef.current?.enterFullscreen();
        }}
        style={[
          styles.filmFullscreenBar,
          { backgroundColor: theme.surfaceSunken, borderTopColor: theme.border },
        ]}
      >
        <Ionicons name="expand-outline" size={15} color={theme.accent} />
        <Text variant="caption" colorRole="accent" style={styles.filmFullscreenLabel}>
          Open full screen
        </Text>
      </Pressable>
    </View>
  );
}

/** Reusable mobile Blender schematic exhibit (static multi-step or animation + steps). */
export function SchematicExhibit({
  exhibit,
  isOnline,
}: {
  readonly exhibit: SchematicExhibitSpec;
  readonly isOnline: boolean;
}) {
  const bundled = EXHIBIT_ASSETS[exhibit.id];
  const remoteVideo = bundled ? undefined : remoteExhibitVideoUri(exhibit.id);
  const videoSource: number | string | undefined =
    bundled?.video ?? (isOnline ? remoteVideo : undefined);
  const reduced = useReduceMotion();
  const [failed, setFailed] = useState(false);
  const hasVideo = Boolean(videoSource);
  const [mode, setMode] = useState<'animation' | 'steps'>(hasVideo ? 'animation' : 'steps');
  const showStepsOnly = !hasVideo || reduced || failed;

  const slides: SchematicStepSlide[] = exhibit.steps.reduce<SchematicStepSlide[]>(
    (acc, { id, title, caption }) => {
      const bundledStill = bundled?.stills[id];
      if (bundledStill !== undefined) {
        acc.push({ id, title, caption, source: bundledStill });
        return acc;
      }
      const remoteUri = remoteExhibitStillUri(exhibit.id, id);
      if (remoteUri) {
        acc.push({ id, title, caption, source: { uri: remoteUri } });
      }
      return acc;
    },
    [],
  );

  if (slides.length === 0) return null;

  return (
    <EntityEditionPanel
      kicker={exhibit.label}
      title={exhibit.title}
      testID={`${exhibit.id}-exhibit`}
    >
      <Text variant="editorial">{exhibit.description}</Text>
      {failed ? (
        <Text accessibilityLiveRegion="polite">Playback unavailable. Showing the steps.</Text>
      ) : null}
      {!showStepsOnly ? (
        <Segmented
          accessibilityLabel={`${exhibit.title} view`}
          options={[
            { id: 'animation', label: 'Animation' },
            { id: 'steps', label: 'Steps' },
          ]}
          value={mode}
          onChange={setMode}
        />
      ) : null}
      <ExhibitFrame
        kind="figure"
        basis={exhibit.label}
        receipt={
          <Receipt
            link={<CitationLink citation={exhibit.citation} isOnline={isOnline} />}
            detail={exhibit.note}
          />
        }
      >
        {showStepsOnly || mode === 'steps' ? (
          <SchematicStepDeck exhibitTitle={exhibit.title} steps={slides} reducedMotion={reduced} />
        ) : (
          <SchematicFilm
            source={videoSource!}
            accessibilityLabel={exhibit.videoAriaLabel ?? exhibit.title}
            onFailure={() => setFailed(true)}
          />
        )}
      </ExhibitFrame>
    </EntityEditionPanel>
  );
}

const styles = StyleSheet.create({
  filmWrap: { width: '100%' },
  film: { width: '100%', aspectRatio: 16 / 9 },
  filmFullscreenBar: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['1'],
  },
  filmFullscreenLabel: { fontWeight: '600' },
  deck: { gap: space['3'] },
  pillRow: { gap: space['2'], paddingVertical: space['1'] },
  stepSlide: { gap: space['2'] },
  stepHeader: { gap: space['1'] },
  stepHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  expandHint: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingHorizontal: space['1'],
  },
  stepCounter: { letterSpacing: 1, textTransform: 'uppercase' },
  progressTrack: {
    flexDirection: 'row',
    gap: space['1'],
  },
  progressSegment: {
    flex: 1,
    height: 2,
  },
  stepControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space['1'],
  },
  stepPagerMeta: {
    letterSpacing: 1,
  },
  fullscreenRoot: {
    flex: 1,
    justifyContent: 'space-between',
  },
  fullscreenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['3'],
    paddingHorizontal: space['4'],
    paddingBottom: space['3'],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fullscreenTitleWrap: {
    flex: 1,
    gap: 2,
  },
  fullscreenCloseBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullscreenStage: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: space['2'],
  },
  fullscreenFooter: {
    paddingHorizontal: space['4'],
    paddingTop: space['3'],
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: space['3'],
  },
  fullscreenNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fullscreenNavBtn: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
});
