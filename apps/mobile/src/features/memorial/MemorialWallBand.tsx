/**
 * Quiet opening Names Wall for native Memorial (P-01 + 2026-11-12 amendment).
 *
 * Renders on Obsidian Ink with bare kicker + title, handwritten-style italic names gently
 * fading in and out, press-and-hold on a name to hold it until release, a "Hold still" toggle,
 * and full `useReduceMotion()` precedence. Zero scores, stats, map pins, or gamification.
 */
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import {
  MIN_TOUCH_TARGET,
  Text,
  radius,
  screenScrollInsets,
  space,
  themeColors,
  useReduceMotion,
} from '@/ui';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { MEMORIAL_INTRO, MEMORIAL_WALL } from './memorial-copy';
import type { MemorialNameEntry } from './types';

const DARK = themeColors.dark;
const HOLD_MS = 3800;
const FADE_IN_MS = 900;
const FADE_OUT_MS = 900;
const AMBIENT_COUNT = 6;

const AMBIENT_POSITIONS = [
  { alignSelf: 'flex-start' as const, opacity: 0.28, paddingLeft: space['2'] },
  { alignSelf: 'flex-end' as const, opacity: 0.22, paddingRight: space['4'] },
  { alignSelf: 'center' as const, opacity: 0.18, paddingLeft: space['6'] },
  { alignSelf: 'flex-start' as const, opacity: 0.24, paddingLeft: space['5'] },
  { alignSelf: 'flex-end' as const, opacity: 0.2, paddingRight: space['2'] },
  { alignSelf: 'center' as const, opacity: 0.26, paddingRight: space['6'] },
] as const;

export type MemorialWallBandProps = {
  readonly names: readonly MemorialNameEntry[];
};

export function MemorialWallBand({ names }: MemorialWallBandProps) {
  const reduceMotion = useReduceMotion();
  const [heldByUser, setHeldByUser] = useState(false);
  const [pressingName, setPressingName] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [fadeAnim] = useState(() => new Animated.Value(1));

  const isStill = reduceMotion || heldByUser || pressingName;

  const wallNames = useMemo(() => {
    if (names.length === 0) return [] as string[];
    const step = Math.max(1, Math.floor(names.length / 24));
    const picked: string[] = [];
    for (let i = 0; i < names.length && picked.length < 24; i += step) {
      picked.push(names[i]!.name);
    }
    return picked;
  }, [names]);

  const ambientNames = useMemo(() => {
    if (wallNames.length <= 1) return [] as string[];
    const out: string[] = [];
    for (let i = 1; i <= AMBIENT_COUNT && i < wallNames.length; i += 1) {
      out.push(wallNames[(activeIndex + i * 3) % wallNames.length]!);
    }
    return out;
  }, [wallNames, activeIndex]);

  const featuredName = wallNames[activeIndex % Math.max(1, wallNames.length)] ?? '';

  useEffect(() => {
    if (isStill || wallNames.length <= 1) {
      fadeAnim.setValue(1);
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    fadeAnim.setValue(0);
    const fadeIn = Animated.timing(fadeAnim, {
      toValue: 1,
      duration: FADE_IN_MS,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    });

    fadeIn.start(({ finished }) => {
      if (cancelled || !finished) return;
      timer = setTimeout(() => {
        if (cancelled) return;
        const fadeOut = Animated.timing(fadeAnim, {
          toValue: 0,
          duration: FADE_OUT_MS,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        });
        fadeOut.start(({ finished: outDone }) => {
          if (!cancelled && outDone) {
            setActiveIndex((idx) => (idx + 1) % wallNames.length);
          }
        });
      }, HOLD_MS);
    });

    return () => {
      cancelled = true;
      if (timer !== undefined) clearTimeout(timer);
      fadeAnim.stopAnimation();
    };
  }, [activeIndex, fadeAnim, isStill, wallNames.length]);

  function handleToggleHold() {
    triggerSelectionHaptic();
    setHeldByUser((prev) => !prev);
  }

  return (
    <View
      style={[
        styles.wall,
        {
          backgroundColor: DARK.canvas,
          borderBottomColor: DARK.border,
        },
      ]}
      testID="memorial-names-wall"
    >
      <View style={styles.topRow}>
        <View style={styles.titleBlock}>
          <Text variant="meta" style={[styles.kicker, { color: DARK.inkMuted }]}>
            {MEMORIAL_INTRO.kicker}
          </Text>
          <Text variant="display" isHeading style={{ color: DARK.ink }}>
            {MEMORIAL_INTRO.title}
          </Text>
        </View>

        <Pressable
          accessibilityRole="switch"
          accessibilityLabel={MEMORIAL_WALL.holdStill}
          accessibilityHint={MEMORIAL_WALL.holdStillHint}
          accessibilityState={{ checked: isStill }}
          onPress={handleToggleHold}
          disabled={reduceMotion}
          testID="memorial-hold-still-toggle"
          style={({ pressed }) => [
            styles.holdToggle,
            {
              backgroundColor: pressed ? DARK.surfaceRaised : DARK.surface,
              borderColor: isStill ? DARK.accent : DARK.border,
              opacity: reduceMotion ? 0.65 : 1,
            },
          ]}
        >
          <Text variant="caption" style={{ color: isStill ? DARK.accent : DARK.inkMuted }}>
            {MEMORIAL_WALL.holdStill}
          </Text>
        </Pressable>
      </View>

      {/* Decorative ambient field + focal name; the alphabetical list below is the accessible path. */}
      <View
        style={styles.field}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={styles.ambientColumn}>
          {ambientNames.slice(0, 3).map((name, idx) => {
            const pos = AMBIENT_POSITIONS[idx]!;
            return (
              <Text
                key={`top-${idx}-${name}`}
                variant="editorial"
                isHeading={false}
                numberOfLines={1}
                style={[
                  styles.ambientName,
                  {
                    color: DARK.inkMuted,
                    alignSelf: pos.alignSelf,
                    opacity: pos.opacity,
                    paddingLeft: 'paddingLeft' in pos ? pos.paddingLeft : 0,
                    paddingRight: 'paddingRight' in pos ? pos.paddingRight : 0,
                  },
                ]}
              >
                {name}
              </Text>
            );
          })}
        </View>

        {featuredName ? (
          <Pressable
            onPressIn={() => setPressingName(true)}
            onPressOut={() => setPressingName(false)}
            style={styles.featuredPress}
            testID="memorial-wall-featured-name"
          >
            <Animated.Text
              style={[
                styles.featuredName,
                {
                  color: DARK.ink,
                  opacity: isStill ? 1 : fadeAnim,
                },
              ]}
              numberOfLines={2}
            >
              {featuredName}
            </Animated.Text>
          </Pressable>
        ) : null}

        <View style={styles.ambientColumn}>
          {ambientNames.slice(3, 6).map((name, idx) => {
            const pos = AMBIENT_POSITIONS[idx + 3]!;
            return (
              <Text
                key={`bot-${idx}-${name}`}
                variant="editorial"
                isHeading={false}
                numberOfLines={1}
                style={[
                  styles.ambientName,
                  {
                    color: DARK.inkMuted,
                    alignSelf: pos.alignSelf,
                    opacity: pos.opacity,
                    paddingLeft: 'paddingLeft' in pos ? pos.paddingLeft : 0,
                    paddingRight: 'paddingRight' in pos ? pos.paddingRight : 0,
                  },
                ]}
              >
                {name}
              </Text>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wall: {
    marginHorizontal: -screenScrollInsets.paddingHorizontal,
    marginTop: -screenScrollInsets.paddingTop,
    paddingHorizontal: screenScrollInsets.paddingHorizontal,
    paddingTop: space['5'],
    paddingBottom: space['5'],
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: space['4'],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space['3'],
  },
  titleBlock: {
    flex: 1,
    gap: space['1'],
  },
  kicker: {
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  holdToggle: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: space['3'],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    gap: space['3'],
    paddingVertical: space['2'],
  },
  ambientColumn: {
    gap: space['2'],
  },
  ambientName: {
    fontFamily: 'Newsreader-Italic',
    fontSize: 15,
    lineHeight: 20,
  },
  featuredPress: {
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: space['2'],
  },
  featuredName: {
    fontFamily: 'Newsreader-Italic',
    fontSize: 24,
    lineHeight: 32,
    textAlign: 'center',
  },
});
