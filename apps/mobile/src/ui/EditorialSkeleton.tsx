/**
 * Flat-matte editorial layout skeletons replacing abrupt ActivityIndicator spinners
 * on Record, Story, Stories, and Presidents loading surfaces.
 *
 * Uses calm tonal steps (`surfaceSunken` / `surface`) with a subtle opacity breath
 * disabled automatically when Reduce Motion is enabled. Zero shadows, zero gradients.
 */
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View, type DimensionValue } from 'react-native';
import { radius, space, useThemeColors } from './tokens';
import { useReduceMotion } from './useReduceMotion';

export type EditorialSkeletonVariant = 'record' | 'story' | 'list' | 'handbook' | 'data';

export type EditorialSkeletonProps = {
  readonly variant?: EditorialSkeletonVariant;
  readonly label?: string;
  readonly testID?: string;
};

function SkeletonBlock({
  width,
  height,
  borderRadius = radius.none,
  aspectRatio,
}: {
  readonly width?: DimensionValue;
  readonly height?: number;
  readonly borderRadius?: number;
  readonly aspectRatio?: number;
}) {
  const theme = useThemeColors();
  return (
    <View
      style={[
        {
          backgroundColor: theme.surfaceSunken,
          borderRadius,
          ...(width !== undefined ? { width } : { width: '100%' }),
          ...(height !== undefined ? { height } : {}),
          ...(aspectRatio !== undefined ? { aspectRatio } : {}),
        },
      ]}
    />
  );
}

export function EditorialSkeleton({
  variant = 'record',
  label = 'Loading',
  testID = 'editorial-skeleton',
}: EditorialSkeletonProps) {
  const theme = useThemeColors();
  const reduceMotion = useReduceMotion();
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.55,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduceMotion]);

  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      testID={testID}
      style={[styles.root, { opacity }]}
    >
      {variant === 'record' ? (
        <View style={styles.stack}>
          <SkeletonBlock aspectRatio={3 / 2} />
          <SkeletonBlock width="42%" height={12} />
          <SkeletonBlock width="86%" height={28} />
          <SkeletonBlock width="64%" height={28} />
          <View style={styles.proseGroup}>
            <SkeletonBlock width="100%" height={15} />
            <SkeletonBlock width="94%" height={15} />
            <SkeletonBlock width="78%" height={15} />
          </View>
          <View
            style={[
              styles.cardPlate,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <SkeletonBlock width="32%" height={12} />
            <SkeletonBlock width="92%" height={16} />
            <SkeletonBlock width="70%" height={14} />
          </View>
        </View>
      ) : null}

      {variant === 'story' ? (
        <View style={styles.stack}>
          <SkeletonBlock width="38%" height={12} />
          <SkeletonBlock width="90%" height={34} />
          <SkeletonBlock width="68%" height={34} />
          <View style={styles.proseGroup}>
            <SkeletonBlock width="100%" height={16} />
            <SkeletonBlock width="96%" height={16} />
            <SkeletonBlock width="84%" height={16} />
          </View>
          <SkeletonBlock aspectRatio={4 / 3} />
          <View style={styles.proseGroup}>
            <SkeletonBlock width="100%" height={15} />
            <SkeletonBlock width="92%" height={15} />
            <SkeletonBlock width="88%" height={15} />
          </View>
        </View>
      ) : null}

      {variant === 'list' ? (
        <View style={styles.stack}>
          {[0, 1, 2].map((index) => (
            <View
              key={index}
              style={[
                styles.cardPlate,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <View style={styles.listRow}>
                <SkeletonBlock width={48} height={56} borderRadius={radius.sm} />
                <View style={styles.listBody}>
                  <SkeletonBlock width="36%" height={11} />
                  <SkeletonBlock width="78%" height={18} />
                  <SkeletonBlock width="62%" height={13} />
                </View>
              </View>
            </View>
          ))}
        </View>
      ) : null}
      {variant === 'handbook' ? (
        <View style={styles.stack}>
          <View
            style={[
              styles.cardPlate,
              styles.roundedPlate,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <SkeletonBlock width="48%" height={11} borderRadius={radius.sm} />
            <SkeletonBlock width="94%" height={22} borderRadius={radius.sm} />
            <SkeletonBlock width="76%" height={22} borderRadius={radius.sm} />
            <SkeletonBlock width="100%" height={14} borderRadius={radius.sm} />
            <SkeletonBlock width="84%" height={14} borderRadius={radius.sm} />
          </View>
          <View
            style={[
              styles.cardPlate,
              styles.roundedPlate,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <SkeletonBlock width="42%" height={14} borderRadius={radius.sm} />
            <SkeletonBlock width="100%" height={52} borderRadius={radius.sm} />
            <SkeletonBlock width="100%" height={52} borderRadius={radius.sm} />
          </View>
        </View>
      ) : null}

      {variant === 'data' ? (
        <View style={styles.stack}>
          {[0, 1].map((index) => (
            <View
              key={index}
              style={[
                styles.cardPlate,
                styles.roundedPlate,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            >
              <SkeletonBlock width="38%" height={11} borderRadius={radius.sm} />
              <SkeletonBlock width="52%" height={30} borderRadius={radius.sm} />
              <SkeletonBlock width="100%" height={16} borderRadius={radius.sm} />
              <SkeletonBlock width="74%" height={16} borderRadius={radius.sm} />
            </View>
          ))}
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
  },
  stack: {
    gap: space['3'],
  },
  proseGroup: {
    gap: space['2'],
    marginTop: space['1'],
  },
  cardPlate: {
    borderWidth: StyleSheet.hairlineWidth,
    padding: space['3'],
    gap: space['2'],
  },
  roundedPlate: {
    borderRadius: radius.md,
    padding: space['4'],
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['3'],
  },
  listBody: {
    flex: 1,
    gap: space['2'],
  },
});
