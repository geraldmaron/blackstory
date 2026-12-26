/**
 * Fluid branded loading / launch screen for BlackStory mobile.
 *
 * Uses the official dark brand symbol with a calm copper breathing halo on the native driver
 * (disabled under Reduce Motion) so cold launches and bootstrap holds feel intentional.
 */
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { Logo } from './Logo';
import { Text } from './Text';
import { nightStage, radius, space } from './tokens';
import { useReduceMotion } from './useReduceMotion';

export type BrandLaunchScreenProps = {
  readonly label?: string;
  readonly testID?: string;
};

export function BrandLaunchScreen({
  label = 'Opening archive',
  testID = 'brand-launch-screen',
}: BrandLaunchScreenProps) {
  const reduceMotion = useReduceMotion();
  const [pulse] = useState(() => new Animated.Value(1));
  const [ringOpacity] = useState(() => new Animated.Value(0.32));

  useEffect(() => {
    if (reduceMotion) {
      pulse.setValue(1);
      ringOpacity.setValue(0.25);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(pulse, {
            toValue: 1.14,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0.65,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(pulse, {
            toValue: 1,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0.22,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion, ringOpacity]);

  return (
    <View
      style={styles.root}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      testID={testID}
    >
      <View style={styles.markWrap}>
        <Animated.View
          style={[
            styles.ring,
            {
              opacity: ringOpacity,
              transform: [{ scale: pulse }],
            },
          ]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
        <Logo variant="symbol" size={88} forceScheme="dark" />
      </View>
      <View style={styles.copy}>
        <Text variant="meta" style={styles.kicker}>
          HISTORY, PINNED TO PLACE
        </Text>
        <Text variant="caption" style={styles.status}>
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: nightStage.ink,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space['6'],
    paddingHorizontal: space['6'],
  },
  markWrap: {
    width: 128,
    height: 128,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: 118,
    height: 118,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: nightStage.ember,
  },
  copy: {
    alignItems: 'center',
    gap: space['1'],
  },
  kicker: {
    color: nightStage.sand,
    letterSpacing: 1.4,
  },
  status: {
    color: nightStage.paperMuted,
  },
});
