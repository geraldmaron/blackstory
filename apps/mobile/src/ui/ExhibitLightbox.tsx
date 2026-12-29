/**
 * Full-screen navigable exhibit & Blender rendering viewer (`ExhibitLightbox`).
 *
 * Designed so dense Blender schematics, infographics, story plates, methodology diagrams, and
 * archival photographs are actually legible on a phone screen:
 * - True pinch-to-zoom (1x to 5x) and single-finger pan when zoomed, with smooth bounds clamping
 * - Double-tap toggle between 1x fit and 2.5x detail zoom; single-tap hides/shows chrome
 * - Horizontal swipe (at 1x) and Previous/Next controls to step across multi-plate exhibits or
 *   every visual in a story without closing the viewer
 * - Dedicated +/- and Reset zoom controls for one-handed use and assistive-tech parity
 * - Full portrait + landscape orientation support so wide 16:9 / 2.3:1 Blender plates expand
 *   edge-to-edge when rotated
 * - Flat-matte Night Stage Ink chrome (zero shadows/blur/glows) honoring reduced motion
 */
import { useEffect, useState } from 'react';
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type PanResponderGestureState,
  type PanResponderInstance,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image as ExpoImage, type ImageSource } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';

import { triggerLightImpact, triggerSelectionHaptic } from '@/lib/haptics';
import { MIN_TOUCH_TARGET, nightStage, radius, space } from './tokens';
import { Text } from './Text';
import { useReduceMotion } from './useReduceMotion';

export type ExhibitLightboxItem = {
  readonly id: string;
  /** Full-resolution image source (`require(...)`, URI string, or Expo `ImageSource`). */
  readonly source: ImageSource | string | number;
  /** Accessible alt description of the visual. */
  readonly alt: string;
  /** Short heading shown in the top bar (defaults to `alt` if omitted). */
  readonly title?: string | undefined;
  /** Optional kicker label (e.g. `PATENT PLATE`, `FIGURE`). */
  readonly kicker?: string | undefined;
  /** Optional explanatory caption shown in the bottom bar. */
  readonly caption?: string | undefined;
  /** Optional source/credit receipt line. */
  readonly credit?: string | undefined;
  /** Optional intrinsic aspect ratio (`width / height`) for optimal stage sizing. */
  readonly aspectRatio?: number | undefined;
};

export type ExhibitLightboxProps = {
  readonly visible: boolean;
  readonly items: readonly ExhibitLightboxItem[];
  readonly index: number;
  readonly onIndexChange?: ((nextIndex: number) => void) | undefined;
  readonly onClose: () => void;
  readonly testID?: string | undefined;
};

const MIN_SCALE = 1;
const MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2.5;
const ZOOM_STEP = 0.75;
const SWIPE_THRESHOLD_PX = 56;
const DOUBLE_TAP_WINDOW_MS = 280;
const TAP_MOVEMENT_SLOP_PX = 10;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function touchDistance(event: GestureResponderEvent): number | null {
  const touches = event.nativeEvent.touches;
  if (!touches || touches.length < 2) return null;
  const a = touches[0]!;
  const b = touches[1]!;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

/**
 * Computes maximum pan offset along an axis so the zoomed image stays anchored to the stage
 * edges rather than drifting into empty ink.
 */
export function maxPanOffset(stageExtent: number, scale: number): number {
  if (scale <= 1 || stageExtent <= 0) return 0;
  return ((scale - 1) * stageExtent) / 2;
}

type GestureControllerCallbacks = {
  readonly onScalePercentChange: (percent: number) => void;
  readonly onToggleChrome: () => void;
  readonly onStepSlide: (delta: -1 | 1) => void;
  readonly isReducedMotion: () => boolean;
  readonly canSwipeSlides: () => boolean;
};

type LightboxGestureController = {
  readonly scaleAnim: Animated.Value;
  readonly txAnim: Animated.Value;
  readonly tyAnim: Animated.Value;
  readonly panResponder: PanResponderInstance;
  readonly setStageSize: (width: number, height: number) => void;
  readonly updateCallbacks: (callbacks: GestureControllerCallbacks) => void;
  readonly zoomIn: () => void;
  readonly zoomOut: () => void;
  readonly resetZoom: (animate?: boolean) => void;
  readonly dispose: () => void;
};

function createGestureController(
  initialWidth: number,
  initialHeight: number,
  initialCallbacks: GestureControllerCallbacks,
): LightboxGestureController {
  const scaleAnim = new Animated.Value(1);
  const txAnim = new Animated.Value(0);
  const tyAnim = new Animated.Value(0);

  let callbacks = initialCallbacks;
  let stageWidth = initialWidth;
  let stageHeight = initialHeight;
  let scale = 1;
  let tx = 0;
  let ty = 0;

  let pinchStartDistance: number | null = null;
  let pinchStartScale = 1;
  let panStartTx = 0;
  let panStartTy = 0;
  let lastTapTime = 0;
  let singleTapTimer: ReturnType<typeof setTimeout> | null = null;

  function applyTransform(nextScale: number, nextTx: number, nextTy: number, animate: boolean) {
    const clampedScale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
    const maxX = maxPanOffset(stageWidth, clampedScale);
    const maxY = maxPanOffset(stageHeight, clampedScale);
    const clampedTx = clampedScale <= 1.01 ? 0 : clamp(nextTx, -maxX, maxX);
    const clampedTy = clampedScale <= 1.01 ? 0 : clamp(nextTy, -maxY, maxY);

    scale = clampedScale;
    tx = clampedTx;
    ty = clampedTy;
    callbacks.onScalePercentChange(Math.round(clampedScale * 100));

    if (animate && !callbacks.isReducedMotion()) {
      Animated.parallel([
        Animated.timing(scaleAnim, {
          toValue: clampedScale,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(txAnim, {
          toValue: clampedTx,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(tyAnim, {
          toValue: clampedTy,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      scaleAnim.setValue(clampedScale);
      txAnim.setValue(clampedTx);
      tyAnim.setValue(clampedTy);
    }
  }

  function toggleDoubleTap() {
    triggerLightImpact();
    if (scale > 1.05) {
      applyTransform(1, 0, 0, true);
    } else {
      applyTransform(DOUBLE_TAP_SCALE, 0, 0, true);
    }
  }

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (event, gestureState) => {
      if (event.nativeEvent.touches.length >= 2) return true;
      return Math.abs(gestureState.dx) > 4 || Math.abs(gestureState.dy) > 4;
    },
    onPanResponderGrant: (event) => {
      const dist = touchDistance(event);
      if (dist !== null) {
        pinchStartDistance = dist;
        pinchStartScale = scale;
      } else {
        pinchStartDistance = null;
      }
      panStartTx = tx;
      panStartTy = ty;
    },
    onPanResponderMove: (event, gestureState: PanResponderGestureState) => {
      const dist = touchDistance(event);
      if (dist !== null) {
        if (pinchStartDistance === null || pinchStartDistance <= 0) {
          pinchStartDistance = dist;
          pinchStartScale = scale;
          return;
        }
        const nextScale = pinchStartScale * (dist / pinchStartDistance);
        applyTransform(nextScale, tx, ty, false);
        return;
      }

      if (scale > 1.02) {
        applyTransform(scale, panStartTx + gestureState.dx, panStartTy + gestureState.dy, false);
      }
    },
    onPanResponderRelease: (event, gestureState) => {
      const wasPinch = pinchStartDistance !== null;
      pinchStartDistance = null;

      if (wasPinch) {
        if (scale < 1.05) applyTransform(1, 0, 0, true);
        return;
      }

      const moved = Math.hypot(gestureState.dx, gestureState.dy);
      if (moved <= TAP_MOVEMENT_SLOP_PX) {
        const now = event.nativeEvent.timestamp || Date.now();
        if (now - lastTapTime <= DOUBLE_TAP_WINDOW_MS) {
          if (singleTapTimer) {
            clearTimeout(singleTapTimer);
            singleTapTimer = null;
          }
          lastTapTime = 0;
          toggleDoubleTap();
        } else {
          lastTapTime = now;
          singleTapTimer = setTimeout(() => {
            callbacks.onToggleChrome();
            singleTapTimer = null;
          }, DOUBLE_TAP_WINDOW_MS);
        }
        return;
      }

      if (scale <= 1.05 && callbacks.canSwipeSlides()) {
        if (
          Math.abs(gestureState.dx) >= SWIPE_THRESHOLD_PX &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.25
        ) {
          callbacks.onStepSlide(gestureState.dx < 0 ? 1 : -1);
        }
      }
    },
    onPanResponderTerminate: () => {
      pinchStartDistance = null;
    },
  });

  return {
    scaleAnim,
    txAnim,
    tyAnim,
    panResponder,
    setStageSize(width: number, height: number) {
      stageWidth = width;
      stageHeight = height;
    },
    updateCallbacks(next: GestureControllerCallbacks) {
      callbacks = next;
    },
    zoomIn() {
      triggerLightImpact();
      applyTransform(scale + ZOOM_STEP, tx, ty, true);
    },
    zoomOut() {
      triggerLightImpact();
      applyTransform(scale - ZOOM_STEP, tx, ty, true);
    },
    resetZoom(animate = true) {
      if (animate) triggerLightImpact();
      applyTransform(1, 0, 0, animate);
    },
    dispose() {
      if (singleTapTimer) {
        clearTimeout(singleTapTimer);
        singleTapTimer = null;
      }
    },
  };
}

function ExhibitLightboxContent({
  activeItem,
  clampedIndex,
  safeCount,
  reduceMotion,
  onIndexChange,
  onClose,
}: {
  readonly activeItem: ExhibitLightboxItem;
  readonly clampedIndex: number;
  readonly safeCount: number;
  readonly reduceMotion: boolean;
  readonly onIndexChange?: ((nextIndex: number) => void) | undefined;
  readonly onClose: () => void;
}) {
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isLandscape = winWidth > winHeight;

  const [chromeVisible, setChromeVisible] = useState(true);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [scalePercent, setScalePercent] = useState(100);
  const [stageSize, setStageSize] = useState({
    width: winWidth,
    height: Math.max(240, winHeight - 200),
  });

  const [controller] = useState(() =>
    createGestureController(winWidth, Math.max(240, winHeight - 200), {
      onScalePercentChange: setScalePercent,
      onToggleChrome: () => setChromeVisible((prev) => !prev),
      onStepSlide: (delta) => {
        const next = clamp(clampedIndex + delta, 0, Math.max(safeCount - 1, 0));
        if (next !== clampedIndex) {
          triggerSelectionHaptic();
          onIndexChange?.(next);
        }
      },
      isReducedMotion: () => reduceMotion,
      canSwipeSlides: () => safeCount > 1,
    }),
  );

  useEffect(() => {
    controller.updateCallbacks({
      onScalePercentChange: setScalePercent,
      onToggleChrome: () => setChromeVisible((prev) => !prev),
      onStepSlide: (delta) => {
        const next = clamp(clampedIndex + delta, 0, Math.max(safeCount - 1, 0));
        if (next !== clampedIndex) {
          triggerSelectionHaptic();
          onIndexChange?.(next);
        }
      },
      isReducedMotion: () => reduceMotion,
      canSwipeSlides: () => safeCount > 1,
    });
  }, [controller, clampedIndex, safeCount, reduceMotion, onIndexChange]);

  useEffect(() => () => controller.dispose(), [controller]);

  const stepSlide = (delta: -1 | 1) => {
    const next = clamp(clampedIndex + delta, 0, Math.max(safeCount - 1, 0));
    if (next !== clampedIndex) {
      triggerSelectionHaptic();
      onIndexChange?.(next);
    }
  };

  const heading = activeItem.title?.trim() || activeItem.alt;
  const counterLabel =
    safeCount > 1
      ? `${activeItem.kicker ? `${activeItem.kicker.toUpperCase()} · ` : ''}${clampedIndex + 1} OF ${safeCount}`
      : activeItem.kicker?.toUpperCase() || 'EXHIBIT VIEW';
  const hasFooterCopy = Boolean(activeItem.caption || activeItem.credit);
  const canZoomOut = scalePercent > 100;
  const canZoomIn = scalePercent < MAX_SCALE * 100;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
      {chromeVisible ? (
        <View
          style={[
            styles.header,
            isLandscape ? styles.headerCompact : undefined,
            { borderBottomColor: nightStage.glassRim },
          ]}
          testID="exhibit-lightbox-header"
        >
          <View style={styles.titleWrap}>
            <Text variant="meta" style={{ color: nightStage.sand }} numberOfLines={1}>
              {counterLabel}
            </Text>
            <Text variant="title" style={{ color: nightStage.paper }} numberOfLines={1}>
              {heading}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close full screen view"
            testID="exhibit-fullscreen-close"
            onPress={() => {
              triggerLightImpact();
              onClose();
            }}
            style={({ pressed }) => [
              styles.iconBtn,
              {
                borderColor: nightStage.glassRim,
                backgroundColor: pressed ? nightStage.glass : 'transparent',
              },
            ]}
          >
            <Ionicons name="close" size={20} color={nightStage.paper} />
          </Pressable>
        </View>
      ) : (
        <View style={styles.floatingCloseWrap} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Show controls"
            testID="exhibit-lightbox-show-controls"
            onPress={() => setChromeVisible(true)}
            style={[styles.floatingPill, { borderColor: nightStage.glassRim }]}
          >
            <Ionicons name="eye-outline" size={16} color={nightStage.paper} />
            <Text variant="meta" style={{ color: nightStage.paper }}>
              Controls
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close full screen view"
            testID="exhibit-fullscreen-close"
            onPress={() => {
              triggerLightImpact();
              onClose();
            }}
            style={[styles.iconBtn, styles.floatingBtnBg, { borderColor: nightStage.glassRim }]}
          >
            <Ionicons name="close" size={20} color={nightStage.paper} />
          </Pressable>
        </View>
      )}

      <View
        style={styles.stage}
        testID="exhibit-lightbox-stage"
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          if (width > 0 && height > 0) {
            setStageSize({ width, height });
            controller.setStageSize(width, height);
          }
        }}
        {...controller.panResponder.panHandlers}
      >
        <Animated.View
          style={[
            styles.canvas,
            {
              width: stageSize.width,
              height: stageSize.height,
              transform: [
                { translateX: controller.txAnim },
                { translateY: controller.tyAnim },
                { scale: controller.scaleAnim },
              ],
            },
          ]}
        >
          <ExpoImage
            source={activeItem.source}
            alt={activeItem.alt}
            accessible
            accessibilityLabel={activeItem.alt}
            contentFit="contain"
            contentPosition="center"
            transition={reduceMotion ? 0 : 120}
            style={styles.image}
            testID="exhibit-lightbox-image"
          />
        </Animated.View>
      </View>

      {chromeVisible ? (
        <View
          style={[
            styles.footer,
            isLandscape ? styles.footerCompact : undefined,
            { borderTopColor: nightStage.glassRim },
          ]}
          testID="exhibit-lightbox-footer"
        >
          <View style={styles.toolbarRow}>
            <View style={styles.zoomGroup} accessibilityLabel="Zoom controls">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Zoom out"
                disabled={!canZoomOut}
                testID="exhibit-lightbox-zoom-out"
                onPress={() => controller.zoomOut()}
                style={[
                  styles.zoomBtn,
                  { borderColor: nightStage.glassRim, opacity: canZoomOut ? 1 : 0.4 },
                ]}
              >
                <Ionicons name="remove" size={18} color={nightStage.paper} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Zoom ${scalePercent} percent. Tap to reset to fit screen`}
                accessibilityLiveRegion="polite"
                testID="exhibit-lightbox-zoom-reset"
                onPress={() => controller.resetZoom(true)}
                style={[styles.zoomReadout, { borderColor: nightStage.glassRim }]}
              >
                <Text variant="meta" style={{ color: nightStage.sand }}>
                  {scalePercent > 100 ? `${scalePercent}% · Reset` : '100%'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Zoom in"
                disabled={!canZoomIn}
                testID="exhibit-lightbox-zoom-in"
                onPress={() => controller.zoomIn()}
                style={[
                  styles.zoomBtn,
                  { borderColor: nightStage.glassRim, opacity: canZoomIn ? 1 : 0.4 },
                ]}
              >
                <Ionicons name="add" size={18} color={nightStage.paper} />
              </Pressable>
            </View>

            {hasFooterCopy ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={captionExpanded ? 'Hide full note' : 'Read full note'}
                testID="exhibit-lightbox-caption-toggle"
                onPress={() => {
                  triggerLightImpact();
                  setCaptionExpanded((prev) => !prev);
                }}
                style={[styles.noteToggleBtn, { borderColor: nightStage.glassRim }]}
              >
                <Ionicons
                  name={captionExpanded ? 'chevron-down' : 'document-text-outline'}
                  size={15}
                  color={nightStage.sand}
                />
                <Text variant="meta" style={{ color: nightStage.paper }}>
                  {captionExpanded ? 'Less' : 'Details'}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {!isLandscape && scalePercent === 100 ? (
            <Text variant="meta" style={styles.hintText}>
              Pinch or double-tap to zoom · Rotate phone for wider view · Tap image to hide bars
            </Text>
          ) : null}

          {hasFooterCopy && (!isLandscape || captionExpanded) ? (
            <ScrollView
              style={captionExpanded ? styles.captionScrollExpanded : styles.captionScrollCompact}
              showsVerticalScrollIndicator={captionExpanded}
            >
              {activeItem.caption ? (
                <Text
                  variant="bodySmall"
                  style={{ color: nightStage.paperMuted }}
                  numberOfLines={captionExpanded ? undefined : 2}
                >
                  {activeItem.caption}
                </Text>
              ) : null}
              {activeItem.credit ? (
                <Text
                  variant="meta"
                  style={[styles.creditText, { color: nightStage.sand }]}
                  numberOfLines={captionExpanded ? undefined : 1}
                >
                  {activeItem.credit}
                </Text>
              ) : null}
            </ScrollView>
          ) : null}

          {safeCount > 1 ? (
            <View style={styles.navRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous visual"
                disabled={clampedIndex === 0}
                testID="exhibit-lightbox-prev"
                onPress={() => stepSlide(-1)}
                style={[
                  styles.navBtn,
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
                {`${clampedIndex + 1} / ${safeCount}`}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next visual"
                disabled={clampedIndex >= safeCount - 1}
                testID="exhibit-lightbox-next"
                onPress={() => stepSlide(1)}
                style={[
                  styles.navBtn,
                  {
                    borderColor: nightStage.glassRim,
                    opacity: clampedIndex >= safeCount - 1 ? 0.4 : 1,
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
      ) : null}
    </SafeAreaView>
  );
}

export function ExhibitLightbox({
  visible,
  items,
  index,
  onIndexChange,
  onClose,
  testID = 'exhibit-fullscreen-modal',
}: ExhibitLightboxProps) {
  const reduceMotion = useReduceMotion();
  const safeCount = items.length;
  const clampedIndex = safeCount > 0 ? clamp(index, 0, safeCount - 1) : 0;
  const activeItem = items[clampedIndex];

  if (!visible || !activeItem) return null;

  return (
    <Modal
      visible={visible}
      animationType={reduceMotion ? 'none' : 'fade'}
      presentationStyle="fullScreen"
      supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
      onRequestClose={onClose}
      testID={testID}
    >
      <StatusBar style="light" />
      <ExhibitLightboxContent
        key={`${activeItem.id}:${clampedIndex}`}
        activeItem={activeItem}
        clampedIndex={clampedIndex}
        safeCount={safeCount}
        reduceMotion={reduceMotion}
        onIndexChange={onIndexChange}
        onClose={onClose}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: nightStage.ink,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['3'],
    paddingHorizontal: space['4'],
    paddingVertical: space['2'],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerCompact: {
    paddingVertical: space['1'],
  },
  titleWrap: {
    flex: 1,
    gap: 2,
  },
  iconBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingCloseWrap: {
    position: 'absolute',
    top: space['3'],
    left: space['4'],
    right: space['4'],
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  floatingPill: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: nightStage.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  floatingBtnBg: {
    backgroundColor: nightStage.ink,
  },
  stage: {
    flex: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvas: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  footer: {
    paddingHorizontal: space['4'],
    paddingTop: space['2'],
    paddingBottom: space['2'],
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: space['2'],
  },
  footerCompact: {
    paddingTop: space['1'],
    paddingBottom: space['1'],
    gap: space['1'],
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  zoomGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  zoomBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomReadout: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteToggleBtn: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
  hintText: {
    color: nightStage.paperMuted,
    opacity: 0.85,
  },
  captionScrollCompact: {
    maxHeight: 68,
  },
  captionScrollExpanded: {
    maxHeight: 160,
  },
  creditText: {
    marginTop: space['1'],
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space['2'],
  },
  navBtn: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['1'],
  },
});
